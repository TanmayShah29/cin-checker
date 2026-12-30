/**
 * The code tables. This is the only file to edit when MCA adds a code.
 *
 * `seen` is how many of the 1,236,019 well-formed CINs in the government data
 * (Delhi, Maharashtra, Gujarat, Daman and Diu, Ladakh; published 13 Oct 2026)
 * use the code. 0 means the code comes from published guides only.
 */

export interface StateCode {
  state: string
  /** Set when the code belongs to one registrar's office, not the whole state. */
  office?: string
  seen: number
}

export const STATES: Record<string, StateCode> = {
  AN: { state: 'Andaman and Nicobar Islands', seen: 0 },
  AP: { state: 'Andhra Pradesh', seen: 0 },
  AR: { state: 'Arunachal Pradesh', seen: 0 },
  AS: { state: 'Assam', seen: 1 },
  BR: { state: 'Bihar', seen: 0 },
  CH: { state: 'Chandigarh', seen: 1 },
  CT: { state: 'Chhattisgarh', seen: 1 },
  DC: { state: 'Delhi', office: 'Delhi II', seen: 5268 },
  DD: { state: 'Daman and Diu', seen: 561 },
  DL: { state: 'Delhi', seen: 449397 },
  DN: { state: 'Dadra and Nagar Haveli', seen: 8 },
  GA: { state: 'Goa', seen: 1 },
  GJ: { state: 'Gujarat', seen: 174227 },
  HP: { state: 'Himachal Pradesh', seen: 1 },
  HR: { state: 'Haryana', seen: 54 },
  JH: { state: 'Jharkhand', seen: 3 },
  JK: { state: 'Jammu and Kashmir', seen: 0 },
  KA: { state: 'Karnataka', seen: 6 },
  KL: { state: 'Kerala', seen: 0 },
  LD: { state: 'Lakshadweep', seen: 0 },
  LH: { state: 'Ladakh', seen: 102 },
  ME: { state: 'Maharashtra', office: 'Nagpur', seen: 2703 },
  MH: { state: 'Maharashtra', seen: 459806 },
  ML: { state: 'Meghalaya', seen: 0 },
  MN: { state: 'Manipur', seen: 0 },
  MP: { state: 'Madhya Pradesh', seen: 8 },
  MR: { state: 'Maharashtra', office: 'Mumbai II', seen: 6004 },
  MZ: { state: 'Mizoram', seen: 0 },
  NL: { state: 'Nagaland', seen: 0 },
  OD: { state: 'Odisha', seen: 2 },
  OR: { state: 'Odisha', seen: 1 },
  PB: { state: 'Punjab', seen: 2 },
  PN: { state: 'Maharashtra', office: 'Pune', seen: 137813 },
  PY: { state: 'Puducherry', seen: 0 },
  RJ: { state: 'Rajasthan', seen: 5 },
  SK: { state: 'Sikkim', seen: 0 },
  TG: { state: 'Telangana', seen: 1 },
  TN: { state: 'Tamil Nadu', seen: 2 },
  TR: { state: 'Tripura', seen: 0 },
  TS: { state: 'Telangana', seen: 0 },
  TZ: { state: 'Tamil Nadu', office: 'Coimbatore', seen: 0 },
  UP: { state: 'Uttar Pradesh', seen: 15 },
  UR: { state: 'Uttarakhand', seen: 1 },
  UT: { state: 'Uttarakhand', seen: 0 },
  UW: { state: 'Uttar Pradesh', office: 'Noida', seen: 17 },
  WB: { state: 'West Bengal', seen: 8 },
  WR: { state: 'West Bengal', office: 'Kolkata II', seen: 0 },
}

export interface TypeCode {
  name: string
  meaning: string
  /** Private companies cannot be listed, so L with one of these is unusual. */
  isPrivate: boolean
  seen: number
  /** Real but so rare that the reader should be told. */
  rare?: string
}

export const TYPES: Record<string, TypeCode> = {
  PTC: { name: 'Private company', meaning: 'Private limited company', isPrivate: true, seen: 1097819 },
  PLC: { name: 'Public company', meaning: 'Public limited company', isPrivate: false, seen: 57334 },
  NPL: { name: 'Not-for-profit company', meaning: 'Section 8 company, formed for charity or similar aims', isPrivate: false, seen: 34369 },
  OPC: { name: 'One-person company', meaning: 'Private company with a single member', isPrivate: true, seen: 30120 },
  FTC: { name: 'Private company, foreign-owned', meaning: 'Private subsidiary of a foreign company', isPrivate: true, seen: 10880 },
  PLN: { name: 'Nidhi company', meaning: 'Public company that takes deposits from and lends to its own members', isPrivate: false, seen: 3348 },
  GAT: { name: 'Private company, limited by guarantee', meaning: 'Members promise a fixed sum instead of holding shares', isPrivate: true, seen: 545 },
  GOI: { name: 'Central government company', meaning: 'Owned by the Government of India', isPrivate: false, seen: 508 },
  ULT: { name: 'Private company, unlimited liability', meaning: 'Members’ liability has no limit', isPrivate: true, seen: 366 },
  SGC: { name: 'State government company', meaning: 'Owned by a state government', isPrivate: false, seen: 357 },
  GAP: { name: 'Public company, limited by guarantee', meaning: 'Members promise a fixed sum instead of holding shares', isPrivate: false, seen: 223 },
  FLC: { name: 'Public company, foreign-owned', meaning: 'Public subsidiary of a foreign company', isPrivate: false, seen: 94 },
  ULL: { name: 'Public company, unlimited liability', meaning: 'Members’ liability has no limit', isPrivate: false, seen: 52 },
  NIL: {
    name: 'Type not recorded',
    meaning: 'The register gives no company type',
    isPrivate: false,
    seen: 3,
    rare: '“NIL” means no company type was recorded. It is very rare: we found it on 3 real companies.',
  },
  SFC: {
    name: 'Type unclear',
    meaning: 'A code we have seen once, on a subsidiary of a foreign company',
    isPrivate: false,
    seen: 1,
    rare: '“SFC” is not a documented company type. We found it on 1 real company, a subsidiary of a foreign company.',
  },
}

/** What people often write instead of the real type code. */
export const TYPE_MIXUPS: Record<string, string> = { PVT: 'PTC', LTD: 'PLC' }
