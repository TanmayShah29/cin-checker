/**
 * Copies a Claude Code chat from its saved file into Markdown, word for word.
 * Usage: node scripts/export-chat.ts <chat.jsonl> <output.md>
 */
import { readFileSync, writeFileSync } from 'node:fs'

interface Block {
  type: string
  text?: string
  name?: string
  input?: unknown
  id?: string
  tool_use_id?: string
  content?: string | Block[]
}
interface Entry {
  type: string
  timestamp?: string
  isCompactSummary?: boolean
  origin?: { kind?: string } | null
  message?: { content?: string | Block[] }
  attachment?: { type?: string; prompt?: string | Block[] }
}

const [source, target] = process.argv.slice(2)
if (!source || !target) throw new Error('Usage: node scripts/export-chat.ts <chat.jsonl> <output.md>')

const time = (at?: string) =>
  at ? new Date(at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST' : ''
/** The app adds these around messages. They are not part of what anyone wrote. */
const withoutAppNotes = (text: string) =>
  text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').replace(/<\/?pasted_content[^>]*>/g, '').trim()
const textOf = (content: string | Block[]) =>
  typeof content === 'string'
    ? withoutAppNotes(content)
    : content.map((b) => (b.type === 'text' ? withoutAppNotes(b.text ?? '') : b.type === 'image' ? '[picture]' : '')).filter(Boolean).join('\n\n')
/** A fence longer than any inside the text, so that the text cannot end it. */
const fenced = (text: string) => {
  const fence = '`'.repeat(Math.max(3, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)))
  return `${fence}\n${text}\n${fence}`
}

const out: string[] = []
/** Question cards. My answer to one is saved as the output of the card. */
const cards = new Set<string>()
const counts = { person: 0, answers: 0, claude: 0, tools: 0 }
const add = (who: string, at: string | undefined, text: string) => out.push(`## ${who}\n\n_${time(at)}_\n\n${text}`)

for (const line of readFileSync(source, 'utf8').split('\n')) {
  if (!line) continue
  const entry = JSON.parse(line) as Entry
  const content = entry.message?.content
  if (entry.type === 'attachment' && entry.attachment?.type === 'queued_command') {
    // Something that arrived while Claude was working.
    const text = textOf(entry.attachment.prompt ?? '')
    if (text.startsWith('<agent-message')) add('Report from a helper agent', entry.timestamp, fenced(text))
    else if (!text.startsWith('<task-notification')) {
      counts.person++
      add('Me', entry.timestamp, text)
    }
  } else if (entry.type === 'user' && content) {
    for (const block of typeof content === 'string' ? [] : content) {
      if (block.type !== 'tool_result' || !cards.has(block.tool_use_id ?? '')) continue
      counts.answers++
      add('My answer to the question card', entry.timestamp, fenced(textOf(block.content ?? '')))
    }
    if (entry.isCompactSummary) out.push('_The chat was long, so Claude Code condensed its memory of it here. Nothing is missing from this file._')
    else if (entry.origin?.kind === 'human') {
      counts.person++
      add('Me', entry.timestamp, textOf(content))
    } else if (entry.origin?.kind === 'peer') add('Report from a helper agent', entry.timestamp, fenced(textOf(content)))
  } else if (entry.type === 'assistant' && Array.isArray(content)) {
    for (const block of content) {
      if (block.type === 'text' && block.text?.trim()) {
        counts.claude++
        add('Claude', entry.timestamp, block.text.trim())
      } else if (block.type === 'tool_use') {
        counts.tools++
        if (block.name === 'AskUserQuestion' && block.id) cards.add(block.id)
        const input = (block.input ?? {}) as Record<string, unknown>
        const body = typeof input.command === 'string' ? input.command : JSON.stringify(input, null, 2)
        out.push(`<details><summary>Claude used ${block.name}</summary>\n\n${fenced(body)}\n\n</details>`)
      }
    }
  }
}

const head = `# Claude Code chat

Copied from Claude Code's saved chat file by \`scripts/export-chat.ts\`. Every message from me and from Claude is here in full, with my answers to its question cards and every command and edit Claude made. Left out: the output of other commands, pictures, and notes added by the app.

${counts.person} messages from me, ${counts.answers} question cards answered, ${counts.claude} from Claude, ${counts.tools} tool uses.`
writeFileSync(target, [head, ...out].join('\n\n') + '\n')
console.log(`${target}: ${counts.person} messages from me, ${counts.answers} question cards answered, ${counts.claude} from Claude, ${counts.tools} tool uses`)
