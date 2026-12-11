'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Shield,
  CheckCircle2,
  XCircle,
  Eye,
  BookOpen,
  Share2,
  Check,
  ArrowLeft,
  ChevronRight,
  Sparkles,
  Smartphone,
} from 'lucide-react'

export interface RoleAccessItem {
  module: string
  level: 'full' | 'unit' | 'view' | 'none'
  note: string
}

export interface RoleWorkflowStep {
  title: string
  where: string
  steps: string[]
}

export interface RoleGuide {
  id: string
  title: string
  titleAr: string
  badge: string
  scope: string
  summary: string
  access: RoleAccessItem[]
  workflows: RoleWorkflowStep[]
  tips: string[]
}

const ROLE_GUIDES: RoleGuide[] = [
  {
    id: 'chef_groupe',
    title: 'Chef de Groupe (Group Leader)',
    titleAr: 'قائد الفوج',
    badge: 'Group Command',
    scope: 'Full Group-Wide Access (All Units, Every Module & Audit Logs)',
    summary:
      'Top operational authority for Groupe Saint Jean Marc. Has full read/write access across every unit, leader account, Activity & Audit Log, Global Quick Search (Ctrl+K), WhatsApp & Push communications, join leads, progression, session planner, treasury, equipment depot, pantry, events, library (with full-text OCR), and Cedars Scout AI.',
    access: [
      { module: 'Leaders & Council', level: 'full', note: 'Onboard leaders, assign multiple roles & troops, reset leader passwords' },
      { module: 'Activity & Audit Log', level: 'full', note: 'Inspect every INSERT, UPDATE, and DELETE across all database tables with actor, timestamp, and before/after diffs' },
      { module: 'Communications & Push', level: 'full', note: 'WhatsApp broadcasts, Arabic circular builder, & direct mobile Push Notifications with lock-screen preview' },
      { module: 'Units / Troops', level: 'full', note: 'Create, rename, and organize all scout units/sections' },
      { module: 'Youth Roster & Patrols', level: 'full', note: 'Add/edit/delete scouts, create patrols, link siblings across any troop, Totem, Medical/Emergency, Export CSV' },
      { module: 'Join / Recruitment Leads', level: 'full', note: 'Capture prospective scouts/parents (including offline queue), follow up, and convert to members' },
      { module: 'Progression & Badges', level: 'full', note: '1-tap rank & badge requirement sign-off, evidence notes, and ceremony readiness tracking across all units' },
      { module: 'Attendance & Session Planner', level: 'full', note: 'Weekly/Activity/Leadership attendance + Canevas meeting session plans & duplication' },
      { module: 'Events & Camps', level: 'full', note: 'Upcoming/Past split, create/edit/delete events, staff, duties, roster + CSV, budget/fees/expenses, pantry requests & Drive docs' },
      { module: 'Library & Archive (OCR)', level: 'full', note: 'Upload/edit/delete PDFs, images, docs, songs & Drive links with automatic full-text OCR search + Event Media Archive' },
      { module: 'Treasury & Dues', level: 'full', note: 'Dues Matrix, Group Ledger (income/expenses), approve Troop Cash Handovers & Disbursement Requests' },
      { module: 'Equipment & Gear', level: 'full', note: 'Manage central catalog, checkouts/returns, Jard physical counts, and write-offs' },
      { module: 'Provisions & Pantry', level: 'full', note: 'Stock Lots (brand/size/expiry), Quick Take/Add, camp requests (FIFO), Activity Logs, Excel/CSV export' },
      { module: 'Global Search & Scout AI', level: 'full', note: 'Ctrl+K multilingual/Arabizi fuzzy search across all modules + live Cedars Scout AI assistant' },
    ],
    workflows: [
      {
        title: '1. Onboard Leaders & Reset Passwords',
        where: 'Sidebar → Leaders & Council',
        steps: [
          'Tap + Onboard Leader, enter full name, email, scout rank, and assign one or more Roles plus a Troop (if unit-level).',
          'Tap Create Leader and share the generated temporary password securely.',
          'If a leader forgets their password, open their card and tap Reset Password to generate a new temporary password.',
        ],
      },
      {
        title: '2. Trace Any Change in the Activity & Audit Log',
        where: 'Sidebar → Activity & Audit Log',
        steps: [
          'Filter by Module / Table (Roster, Pantry, Equipment, Treasury, Events, Library, etc.) or Action (INSERT, UPDATE, DELETE).',
          'Use the search bar (supports English, French, Arabic & Arabizi) to find a specific leader, item, or record ID.',
          'Tap any row to expand the JSON diff showing exact changed fields, actor name, and timestamp.',
        ],
      },
      {
        title: '3. Send WhatsApp Circulars or Lock-Screen Push Alerts',
        where: 'Sidebar → Communications & Alerts',
        steps: [
          'WhatsApp Broadcast: pick an Arabic circular template (or tap صانع النماذج Builder to save a custom template), choose recipients/Parents Group, and confirm dispatch.',
          'Push Notifications: switch to Push Notifications, target All Devices or Specific Users (filter by troop or "Has Device"), preview the lock screen, tap Test on My Phone, then Broadcast.',
        ],
      },
      {
        title: '4. Manage Units, Youth Roster, Patrols & Join Leads',
        where: 'Sidebar → Units / Youth Roster / Join Leads',
        steps: [
          'Units / Troops: create or rename sections and verify troop leaders.',
          'Youth Roster: tap + Add Scout for EN/AR names, medical/blood type, emergency contacts, and cross-troop sibling linking; tap + Patrol to organize patrols; tap CSV to export.',
          'Join / Leads: review prospective scouts captured at events or walk-ins, update follow-up status, and convert accepted leads into the Youth Roster.',
        ],
      },
      {
        title: '5. Oversee Attendance, Progression & Session Planner',
        where: 'Sidebar → Attendance / Progression / Session Planner',
        steps: [
          'Attendance: tap New Session (Weekly, Activity, or Leadership), mark Present/Late/Excused/Absent + reasons, and tap Save Sheet.',
          'Progression & Badges: select a unit/scout, tap requirements to sign off milestones or attach evidence notes.',
          'Session Planner (Canevas): create structured meeting timelines or duplicate an existing meeting plan to save prep time.',
        ],
      },
      {
        title: '6. Run Events, Library (OCR), Treasury, Gear & Pantry',
        where: 'Sidebar → Events / Library / Treasury / Equipment / Pantry',
        steps: [
          'Events & Camps: upcoming events appear first (nearest to latest), followed by past events. Open an event for Staff, Youth Duties, Roster (+ CSV), Budget/Fees, Pantry Requests, and Drive Docs.',
          'Library & Archive: upload PDFs/images/songs—text is automatically extracted for full-text search across titles and file contents.',
          'Treasury, Equipment & Pantry: approve Troop Cash Handovers in Treasury, run Jard counts/checkouts in Equipment, and monitor Low Stock / Expiring <45d KPIs in Pantry.',
        ],
      },
      {
        title: '7. Instant Global Search & Cedars Scout AI',
        where: 'Top Header Search (Ctrl+K) & Floating ⚜️ AI Button',
        steps: [
          'Tap Search in the header (or press Ctrl+K) to jump straight to any Scout, Event, Archive PDF/content, Pantry item, or Equipment item using English, French, Arabic, or Arabizi.',
          'Tap the bottom-right ⚜️ AI button to ask live questions (e.g., unpaid dues, expiring pantry stock, library circulars, or attendance stats).',
        ],
      },
    ],
    tips: [
      'You can hold multiple roles simultaneously—permissions combine automatically.',
      'Use the Refresh icon in the top header bar on mobile PWA to pull the latest updates from other leaders.',
      'An amber Offline Banner appears automatically if you lose signal at a camp.',
    ],
  },
  {
    id: 'assistant_chef_groupe',
    title: 'Assistant Chef de Groupe',
    titleAr: 'مساعد قائد الفوج',
    badge: 'Group Command',
    scope: 'Full Group-Wide Access (All Units, Every Module & Audit Logs)',
    summary:
      'Shares full group-wide operational command with the Chef de Groupe across leaders, Activity & Audit Log, communications, push alerts, units, youth roster, join leads, progression, session planner, attendance, events, library (OCR), treasury, equipment, pantry, Global Search, and Cedars Scout AI.',
    access: [
      { module: 'Leaders & Audit Log', level: 'full', note: 'Onboard leaders, assign roles, reset passwords, and inspect the Activity & Audit Log' },
      { module: 'Communications & Push', level: 'full', note: 'Send WhatsApp broadcasts, manage templates & dispatch mobile Push Notifications' },
      { module: 'Units / Roster / Leads', level: 'full', note: 'Full read/write across all troops, patrols, siblings, join leads & CSV export' },
      { module: 'Progression & Planner', level: 'full', note: 'Sign off scout badges/ranks and build or duplicate Canevas session plans' },
      { module: 'Attendance & Events', level: 'full', note: 'Take attendance for any unit and manage all group/unit events, staff, duties & budgets' },
      { module: 'Library & Archive (OCR)', level: 'full', note: 'Upload/manage resources (auto-OCR searchable) & browse Event Media Archive' },
      { module: 'Treasury / Gear / Pantry', level: 'full', note: 'Full access to Dues/Handovers/Ledger, Equipment Jard/Checkouts, and Pantry Lots/FIFO' },
      { module: 'Global Search & Scout AI', level: 'full', note: 'Ctrl+K cross-module fuzzy search + live Cedars Scout AI queries' },
    ],
    workflows: [
      {
        title: '1. Onboard Leaders, Reset Passwords & Check Audit Logs',
        where: 'Sidebar → Leaders & Council / Activity & Audit Log',
        steps: [
          'Open Leaders & Council to onboard new leaders, update roles/troop scopes, or reset forgotten passwords.',
          'Open Activity & Audit Log to filter by module or action (INSERT/UPDATE/DELETE) and inspect exact field changes.',
        ],
      },
      {
        title: '2. Create & Run a Group Event or Camp',
        where: 'Bottom Nav → Events → + Event',
        steps: [
          'Tap + Event, set Title, Type (Camp / Meeting / Activity), Start/End dates, location, fee, and Target Troops.',
          'Inside the event: configure Staff & Youth Duties, manage Roster (+ Export CSV), track Fees & Expenses, request Pantry items, and upload Drive Documents.',
        ],
      },
      {
        title: '3. Send WhatsApp Circulars or Push Notifications',
        where: 'Sidebar → Communications & Alerts',
        steps: [
          'Use WhatsApp Broadcast for Arabic parent/leader circulars.',
          'Switch to Push Notifications, filter Specific Users by Troop or Has Device, tap Test on My Phone, and Broadcast.',
        ],
      },
      {
        title: '4. Oversee Roster, Progression, Attendance & Session Plans',
        where: 'Sidebar → Youth Roster / Progression / Attendance / Planner',
        steps: [
          'Add/edit scouts, create patrols, and convert Join Leads into active members.',
          'Review attendance sessions across troops, sign off Progression milestones, and share Canevas session plans.',
        ],
      },
      {
        title: '5. Manage Library (OCR), Treasury, Equipment & Pantry',
        where: 'Sidebar → Library / Treasury / Equipment / Pantry',
        steps: [
          'Upload circulars/manuals in Library (OCR extracts text automatically for Global Search).',
          'Approve Troop Cash Handovers in Treasury, audit Gear in Equipment, and fulfill FIFO camp requests in Pantry.',
        ],
      },
    ],
    tips: [
      'Install the portal via Share → Add to Home Screen (iPhone) or Install App (Android) to receive lock-screen push alerts.',
      'Use Ctrl+K (or the header Search icon) to jump straight to any file, scout, event, or item.',
    ],
  },
  {
    id: 'amin_serr_group',
    title: 'Secrétaire Général (Group Secretary)',
    titleAr: 'أمين السر العام',
    badge: 'Secretariat',
    scope: 'Group-Wide Administration, Audit Log, Roster, Leads, Attendance, Events, Library & WhatsApp',
    summary:
      'Maintains the official group registry and archive: leader directory, Activity & Audit Log, units, youth roster, patrols, join leads, progression, attendance, session planner, events, library & event media archive, and WhatsApp circulars. Has read-only access to Pantry and no access to Treasury or Equipment.',
    access: [
      { module: 'Leaders & Audit Log', level: 'full', note: 'Manage leader profiles, role/troop assignments, password resets & inspect Activity & Audit Log' },
      { module: 'Communications (WhatsApp)', level: 'full', note: 'Send WhatsApp circulars & build custom templates (Push Notifications tab is restricted to Group Leader/Assistant)' },
      { module: 'Units / Roster / Patrols', level: 'full', note: 'Create units/patrols, add/edit/delete scouts, cross-troop sibling linking, medical/totem, 1-tap Call/WhatsApp & CSV Export' },
      { module: 'Join Leads & Progression', level: 'full', note: 'Manage prospective scout leads and track rank/badge progression across units' },
      { module: 'Attendance & Session Planner', level: 'full', note: 'Create sessions & record attendance across all units & leadership meetings + Canevas planner' },
      { module: 'Events & Camps', level: 'full', note: 'Create/edit events, manage staff, duties, participant rosters (+ CSV Export), fees & Google Drive documents' },
      { module: 'Library & Archive (OCR)', level: 'full', note: 'Upload, edit & delete group documents, songs & browse Event Media Archive (searchable by content)' },
      { module: 'Provisions & Pantry', level: 'view', note: 'View central stock & activity logs (read-only; cannot add/remove stock)' },
      { module: 'Treasury & Equipment', level: 'none', note: 'Restricted to Treasurer, Quartermaster & Group Command' },
    ],
    workflows: [
      {
        title: '1. Manage Youth Roster, Siblings & Export CSV',
        where: 'Bottom Nav → Scouts',
        steps: [
          'Tap + Add Scout to enter EN/AR name, birth date, blood type, allergies, parent phones, emergency contact, troop, and patrol.',
          'In Family / Siblings, search for siblings across ANY troop in the group and link them.',
          'Tap the CSV button at the top right anytime to download the filtered roster for Excel.',
        ],
      },
      {
        title: '2. Create Patrols & Track Join Leads',
        where: 'Scouts → + Patrol / Sidebar → Join Leads',
        steps: [
          'Tap + Patrol at the top right, choose the Troop/Unit, enter the Patrol name, and save.',
          'Edit any scout profile to assign them to that patrol or set their patrol role (e.g., amin_serr, sandou2, tejhizet).',
          'Open Join / Leads to follow up with prospective scouts and convert approved ones into the Roster.',
        ],
      },
      {
        title: '3. Record Attendance & Manage Leadership Meetings',
        where: 'Bottom Nav → Attendance & Sidebar → Session Planner',
        steps: [
          'Tap New Session, choose Weekly Meeting, Activity, or Leadership Meeting, pick the date, and mark statuses + excuse reasons.',
          'Open Session Planner (Canevas) to view or duplicate meeting plans across troops.',
        ],
      },
      {
        title: '4. Archive Circulars & Documents (Auto-OCR Searchable)',
        where: 'Sidebar → Library & Archive',
        steps: [
          'Tap + Upload Resource, pick Category, Branch Scope, Year, and attach a PDF, image, doc, or song.',
          'Text inside uploaded PDFs and images is extracted automatically so anyone can find them via Library Search, Global Search (Ctrl+K), or Scout AI.',
        ],
      },
      {
        title: '5. Manage Leaders, Audit Log & WhatsApp Broadcasts',
        where: 'Sidebar → Leaders / Activity & Audit Log / Communications',
        steps: [
          'Onboard leaders or reset passwords in Leaders & Council; trace record edits in Activity & Audit Log.',
          'Open Communications & Alerts → WhatsApp Broadcast, pick or build an Arabic circular template, select recipients, and send.',
        ],
      },
    ],
    tips: [
      'Event files uploaded in any Event\'s Documents tab automatically appear in Library & Archive → Event Media organized by Year & Event.',
      'Use Global Search (Ctrl+K) to search inside archived PDFs and circulars using Arabic, English, French, or Arabizi.',
    ],
  },
  {
    id: 'amin_sandou2_group',
    title: 'Trésorier Général (Group Treasurer)',
    titleAr: 'أمين الصندوق العام',
    badge: 'Treasury',
    scope: 'Group-Wide Treasury, Annual Dues, Handovers, Disbursements & Event Budgets',
    summary:
      'Controls all group financial operations: tracking monthly/annual scout dues across all units, approving troop cash handovers, processing disbursement requests, managing event budgets/fees, and logging group income/expenses.',
    access: [
      { module: 'Treasury & Dues', level: 'full', note: 'Dues Matrix (pay single or multiple months), Group Ledger, approve Handovers & Disbursement Requests' },
      { module: 'Events & Camps', level: 'view', note: 'View all events, collect participant fees, log event expenses & inspect event financial balance' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse resources, Event Media Archive & search financial docs' },
      { module: 'Global Search & Scout AI', level: 'full', note: 'Search events/archive (Ctrl+K) & ask Cedars Scout AI for unpaid dues or expense summaries' },
      { module: 'Roster / Attendance / Pantry / Gear', level: 'none', note: 'Managed by Secretary, Troop Leaders, Mounet & Quartermaster' },
    ],
    workflows: [
      {
        title: '1. Record Scout Dues Payments (Single or Multi-Month)',
        where: 'Bottom Nav → Treasury → Dues Tab',
        steps: [
          'Filter by Troop or search a scout by name.',
          'Tap Pay $X on any pending month pill (or select multiple months) to mark dues paid immediately.',
          'Verify the updated unit collection total at the top of the Dues Matrix.',
        ],
      },
      {
        title: '2. Approve Troop Cash Handovers & Disbursements',
        where: 'Bottom Nav → Treasury → Handovers Tab',
        steps: [
          'Review pending cash handovers submitted by Troop Leaders (Chef d\'Unité or Unit Sandou2).',
          'Tap Mark Received once physical cash is handed over—the Group Ledger updates automatically.',
          'Review and approve/reject unit disbursement requests with notes.',
        ],
      },
      {
        title: '3. Log Group Income & Expenses in the Ledger',
        where: 'Bottom Nav → Treasury → Ledger Tab',
        steps: [
          'Tap + Record Transaction, choose Income or Expense, enter category, amount, date, and description.',
          'Review monthly statements and filter transactions by category or date range.',
        ],
      },
      {
        title: '4. Manage Event Fees & Camp Expenses',
        where: 'Bottom Nav → Events → Open Event → Budget Tab',
        steps: [
          'Open any event and switch to the Budget / Finances tab.',
          'Mark participant fees as Paid and log camp expenses to see real-time event profit/loss.',
        ],
      },
    ],
    tips: [
      'You can ask Cedars Scout AI (⚜️ button) to summarize unpaid dues or recent expenses at any time.',
      'Every dues and ledger change is automatically tracked in the group Audit Log.',
    ],
  },
  {
    id: 'amin_tejhizet_group',
    title: 'Quartier-Maître (Equipment & Gear)',
    titleAr: 'أمين التجهيزات',
    badge: 'Logistics',
    scope: 'Central Equipment Catalog, Checkouts, Jard Physical Counts & Write-Offs',
    summary:
      'Manages all physical scout gear (tents, ropes, stoves, lamps, first-aid kits). Maintains catalog quantities, tracks troop checkouts/returns, runs periodic Jard (physical inventory) counts, and logs damaged or lost write-offs.',
    access: [
      { module: 'Equipment & Gear', level: 'full', note: 'Add/edit/delete catalog items, issue & return Checkouts, run Jard physical counts, submit & process Write-Offs' },
      { module: 'Events & Camps', level: 'view', note: 'View upcoming/past event dates & coordinate gear preparation' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse resources & Event Media Archive' },
      { module: 'Global Search (Ctrl+K)', level: 'full', note: 'Quickly find equipment by name, category, or locker location' },
      { module: 'Roster / Treasury / Pantry', level: 'none', note: 'Restricted to respective owners' },
    ],
    workflows: [
      {
        title: '1. Add & Organize Equipment Catalog Items',
        where: 'Sidebar → Equipment & Gear → + New Item',
        steps: [
          'Tap + New Item to enter gear name, category, shelf/locker location (e.g., Main Depot or Troop Locker), total quantity, and condition breakdown (Good, Fair, Needs Repair, Damaged).',
          'Use Search or Category/Location filters to inspect stock across lockers.',
        ],
      },
      {
        title: '2. Issue & Return Gear Checkouts for Events',
        where: 'Equipment & Gear → Checkouts Tab',
        steps: [
          'Tap + Checkout Gear, pick the item, quantity, recipient troop/leader, and linked event.',
          'When gear comes back after camp, tap Return, confirm condition, and available stock updates automatically.',
        ],
      },
      {
        title: '3. Run a Jard (Physical Count) & Process Write-Offs',
        where: 'Equipment & Gear → Jard / Write-Offs',
        steps: [
          'Open Jard Count, filter by locker/location if needed, and enter the actual counted quantities on shelves.',
          'Save discrepancies cleanly, and use the Write-Offs tab to retire permanently damaged or lost gear with a reason.',
        ],
      },
    ],
    tips: [
      'Troop leaders do not have direct write access to central Equipment—use Checkouts to track what each troop borrows for camps.',
    ],
  },
  {
    id: 'mas2oul_mounet',
    title: 'Responsable Mounet (Pantry & Provisions)',
    titleAr: 'مسؤول المؤونة',
    badge: 'Provisions',
    scope: 'Central Pantry Inventory, Brand/Expiry Lots, FIFO Requests & Stock Logs',
    summary:
      'Manages all food and camp provisions. Tracks exact brands, package sizes (e.g., 1kg, 25 sachets), expiry dates, shelf locations, fulfills camp requests using FIFO (earliest expiry first), and exports Excel/CSV stock sheets.',
    access: [
      { module: 'Provisions & Pantry', level: 'full', note: 'Add/edit items, Stock Lots (brand/size/expiry), Quick Take/Add, Activity Logs, Camp Requests (FIFO), Excel & CSV Export' },
      { module: 'Events & Camps', level: 'view', note: 'View camp dates & incoming provision requests' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse shared resources & Event Media Archive' },
      { module: 'Global Search & Scout AI', level: 'full', note: 'Search pantry items (Ctrl+K) & ask Cedars Scout AI about expiring or low stock' },
      { module: 'Roster / Treasury / Equipment', level: 'none', note: 'Restricted to respective owners' },
    ],
    workflows: [
      {
        title: '1. Add or Edit Items with Brands & Expiry Dates',
        where: 'Sidebar → Provisions & Pantry → Add Item / Edit Icon',
        steps: [
          'Tap Add Item (choose Detailed Lots for multiple brands/expiries, or Quick Add for a single batch).',
          'Under Stock Lots, tap Add Lot and fill Brand / Type, Size / Format (e.g., 1kg or 25 sachets), Qty, and Expiry Date.',
          'Tap Save to Pantry—stock totals and expiry alerts update automatically.',
        ],
      },
      {
        title: '2. Take or Restock Provisions (Exact Brand & Expiry Lot)',
        where: 'Provisions & Pantry → Item Card → - Take / + Add',
        steps: [
          'Tap - Take or + Add directly on any item card.',
          'Select the exact Brand & Expiry Lot you are taking from or adding to, enter quantity + optional reason, and confirm.',
          'Every adjustment is logged in the Activity Logs tab with user, timestamp, and batch details.',
        ],
      },
      {
        title: '3. Fulfill Camp Requests (FIFO) & Export Stock',
        where: 'Provisions & Pantry → Camp Requests / Download Icon',
        steps: [
          'Open Camp Requests to review provisions requested by camp leaders and approve deduction using earliest-expiry-first (FIFO).',
          'Tap the Download icon at the top right to export the full pantry as Excel (.xlsx) or CSV.',
        ],
      },
    ],
    tips: [
      'Tap the top KPI cards (All Stock, Low Stock, Exp <45d, Expired) to filter expiring or low items instantly before every camp.',
    ],
  },
  {
    id: 'ka2ed_fer2a',
    title: "Chef d'Unité (Troop Leader)",
    titleAr: 'قائد الوحدة',
    badge: 'Unit Command',
    scope: 'Assigned Troop / Section Only (Scouts, Patrols, Progression, Attendance, Planner, Unit Dues & Events)',
    summary:
      'Leads a specific scout unit (Zaharat, Afrodit, Ahiram, Alissar, Jaramiz, or Ra3). Manages unit scouts, patrols, scout progression & badges, weekly attendance, Canevas meeting session plans, unit dues & handovers, unit events, and Google Drive media/document uploads.',
    access: [
      { module: 'Youth Roster & Patrols', level: 'unit', note: 'Add/edit unit scouts, create patrols, cross-troop sibling linking, medical/totem, 1-tap Call/WhatsApp & CSV Export' },
      { module: 'Progression & Badges', level: 'unit', note: '1-tap requirement sign-off, evidence notes, and ceremony-ready tracking for your unit scouts' },
      { module: 'Attendance & Session Planner', level: 'unit', note: 'Create attendance sessions, mark Present/Late/Excused/Absent + reasons, and build/duplicate Canevas meeting plans' },
      { module: 'Events & Camps', level: 'unit', note: 'Create unit events, manage roster & attendance (+ CSV Export), collect fees, upload photos/docs to Google Drive' },
      { module: 'Treasury & Dues', level: 'unit', note: 'Collect unit dues and submit cash handovers to Group Treasurer' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse manuals, songs (lyrics/chords/MP3), searchable PDFs & Event Media Archive' },
      { module: 'Global Search & Scout AI', level: 'full', note: 'Ctrl+K quick search across your scouts, events & library + Cedars Scout AI' },
      { module: 'Leaders / Communications / Pantry / Gear', level: 'none', note: 'Managed at Group level' },
    ],
    workflows: [
      {
        title: '1. Manage Unit Scouts, Patrols & Siblings',
        where: 'Bottom Nav → Scouts',
        steps: [
          'Tap + Add Scout to register a new youth in your unit (EN/AR name, birth date, blood type, allergies, parent contacts).',
          'Tap + Patrol at the top right to create a Patrol/Sixaine, then edit scouts to assign their patrol and patrol role.',
          'Use Family / Siblings to link brothers/sisters across any troop, or tap Call/WhatsApp on any scout card to contact parents.',
        ],
      },
      {
        title: '2. Track Scout Progression & Sign Off Badges',
        where: 'Sidebar → Progression & Badges',
        steps: [
          'Select a scout or progression class in your unit.',
          'Tap any requirement row to toggle completion (1-tap sign-off) and optionally attach an evidence note or photo.',
          'Filter by Ceremony Ready before investitures or badge courts.',
        ],
      },
      {
        title: '3. Take Weekly Attendance & Plan Sessions (Canevas)',
        where: 'Bottom Nav → Attendance & Sidebar → Session Planner',
        steps: [
          'Attendance: tap New Session, pick Weekly Meeting or Activity, select date, mark Present/Late/Excused/Absent (+ reason), and tap Save Sheet.',
          'Session Planner: open Session Planner (Canevas) to build timed meeting blocks or duplicate a past meeting plan.',
        ],
      },
      {
        title: '4. Run Unit Events, Rosters & Camp Media',
        where: 'Bottom Nav → Events → Open Event',
        steps: [
          'Tap + Event to create a unit meeting/outing, or open an existing event.',
          'Use Roster to add/remove unit scouts and Export CSV; use Documents to upload camp photos/PDFs (they auto-sync to Google Drive and Library → Event Media).',
        ],
      },
      {
        title: '5. Collect Unit Dues & Submit Cash Handovers',
        where: 'Bottom Nav → Treasury',
        steps: [
          'Open the Dues tab to mark monthly dues paid for scouts in your unit.',
          'When ready to transfer collected cash to the Group Treasurer, open Handovers and submit a cash handover.',
        ],
      },
    ],
    tips: [
      'You can delegate unit secretary (amin_serr), treasurer (sandou2), or quartermaster (tejhizet) patrol roles to senior scouts from their profile.',
      'Use Global Search (Ctrl+K) to jump straight to any scout in your unit, event, or archive manual.',
    ],
  },
  {
    id: 'mouse3ed_ka2ed_fer2a',
    title: "Assistant Chef d'Unité (Assistant Troop Leader)",
    titleAr: 'مساعد قائد الوحدة',
    badge: 'Unit Command',
    scope: 'Assigned Troop / Section Only',
    summary:
      'Supports the Chef d\'Unité with day-to-day unit operations: youth roster, patrols, progression & badges, weekly attendance, Canevas session planner, unit dues, unit events, and Google Drive media/document uploads.',
    access: [
      { module: 'Youth Roster & Patrols', level: 'unit', note: 'Add/edit unit scouts, create patrols, cross-troop sibling linking & CSV Export' },
      { module: 'Progression & Badges', level: 'unit', note: 'Sign off scout badge/rank requirements and log evidence notes' },
      { module: 'Attendance & Session Planner', level: 'unit', note: 'Create sessions, take weekly unit attendance, and prepare Canevas meeting plans' },
      { module: 'Events & Camps', level: 'unit', note: 'Create/manage unit events, rosters (+ CSV Export), fees & Drive uploads' },
      { module: 'Treasury & Dues', level: 'unit', note: 'Collect unit dues and log handovers' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse resources, songbook & Event Media Archive' },
      { module: 'Equipment / Pantry / Leaders', level: 'none', note: 'Managed at Group level' },
    ],
    workflows: [
      {
        title: '1. Take Weekly Attendance & Update Unit Roster',
        where: 'Bottom Nav → Attendance / Scouts',
        steps: [
          'Open Attendance → New Session to log weekly presence, lateness, or excused absences for your unit.',
          'Open Scouts to update parent phone numbers, medical notes, or patrol assignments and export CSV.',
        ],
      },
      {
        title: '2. Sign Off Progression & Build Session Plans',
        where: 'Sidebar → Progression & Badges / Session Planner',
        steps: [
          'Open Progression & Badges during meetings or camps to check off completed scout requirements in 1 tap.',
          'Open Session Planner (Canevas) to prepare or duplicate weekly meeting schedules.',
        ],
      },
      {
        title: '3. Track Unit Dues & Support Unit Events',
        where: 'Bottom Nav → Treasury / Events',
        steps: [
          'Open Treasury to record monthly dues collected from scouts in your unit.',
          'Open Events to manage unit participant rosters and upload camp photos/documents to Google Drive.',
        ],
      },
    ],
    tips: [
      'Coordinate with your Chef d\'Unité before submitting cash handovers to the Group Treasurer.',
    ],
  },
  {
    id: 'mas2oul_nachatet',
    title: 'Responsable Activités (Mas2oul Nachatet)',
    titleAr: 'مسؤول النشاطات',
    badge: 'Activities',
    scope: 'Full Event & Camp Management Across All Group Events',
    summary:
      'Coordinates and edits all group and unit events/camps: upcoming vs past event timelines, event details, staff hierarchy & custom roles, Mahemm/youth duties, scout participant rosters, event budgets/fees, Drive documents, and event deletion.',
    access: [
      { module: 'Events & Camps', level: 'full', note: 'Create, edit all details, delete events (swipe left on mobile), manage Staff Roles, Mahemm/Duties, Roster & CSV Export, Fees/Expenses & Drive Docs' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse group resources & Event Media Archive' },
      { module: 'Global Search (Ctrl+K)', level: 'full', note: 'Quickly jump to any event or archive resource' },
      { module: 'Leaders / Communications / Pantry / Gear', level: 'none', note: 'Restricted unless another role is also assigned' },
    ],
    workflows: [
      {
        title: '1. Create & Configure an Event or Camp',
        where: 'Bottom Nav → Events → + Event',
        steps: [
          'Tap + Event, fill Title, Event Type, Start/End dates, Location, Fee, and select Target Troops (or Group-Wide).',
          'Upcoming events automatically appear first (nearest to latest), visually separated from Past Events.',
        ],
      },
      {
        title: '2. Manage Staff Hierarchy, Youth Duties & Roster',
        where: 'Bottom Nav → Events → Open Event',
        steps: [
          'Overview tab: assign Staff Roles (including custom roles & multiple assignees) and Mahemm/Youth Duties (e.g., Kawkabe, Khedmet Eddes, Chorale).',
          'Roster tab: add/remove participants, mark event attendance, or tap Export CSV.',
          'Budget & Documents tabs: review fees/expenses and attach Google Drive files or folders.',
        ],
      },
      {
        title: '3. Edit or Delete an Event',
        where: 'Bottom Nav → Events',
        steps: [
          'Tap the Edit icon on an event card to update title, dates, location, or fee.',
          'To delete an event on mobile, swipe left on the card (or tap the Trash icon) and confirm.',
        ],
      },
    ],
    tips: [
      'Use the Search bar (supports English, Arabic, and Arabizi like "eftiteh") and From/To date filters to find any event quickly.',
    ],
  },
  {
    id: 'mas2oul_intime2',
    title: 'Responsable Recrutement (Mas2oul Intime2)',
    titleAr: 'مسؤول الانتماء',
    badge: 'Recruitment',
    scope: 'Join & Recruitment Leads Management (Online & Offline)',
    summary:
      'Captures and follows up with prospective scouts and parents at registration booths, open days, and camps. Works even offline with automatic background sync, and lets you link leads to recruitment events.',
    access: [
      { module: 'Join / Recruitment Leads', level: 'full', note: 'Add new leads (works offline via local queue), filter by status/troop/event, update follow-up notes & convert to members' },
      { module: 'Events & Camps', level: 'view', note: 'View events to tag where prospective scouts registered' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse shared registration forms & group guides' },
      { module: 'Roster / Treasury / Pantry / Gear', level: 'none', note: 'Restricted unless Secretary or Troop Leader role is also assigned' },
    ],
    workflows: [
      {
        title: '1. Capture a New Prospective Scout (Even Offline)',
        where: 'Sidebar → Join / Leads → + Add Lead',
        steps: [
          'Select a Default Event at the top if you are at a recruitment booth so every lead is tagged automatically.',
          'Tap + Add Lead, enter child name, age/birth year, suggested troop, parent phone, and notes, then save.',
          'If you have no signal, leads save safely in the offline queue and sync automatically once you reconnect.',
        ],
      },
      {
        title: '2. Follow Up & Track Lead Status',
        where: 'Sidebar → Join / Leads',
        steps: [
          'Search leads in English, Arabic, or Arabizi, or filter by status (New, Contacted, Joined, Archived).',
          'Tap Call / WhatsApp directly from the lead card to reach parents and update follow-up notes.',
        ],
      },
    ],
    tips: [
      'Always keep the Join / Leads tab open at open-day booths—the form is optimized for rapid 15-second mobile entry.',
    ],
  },
  {
    id: 'mas2oul_toswir',
    title: 'Responsable Média (Media & Photography)',
    titleAr: 'مسؤول الإعلام والتصوير',
    badge: 'Media',
    scope: 'Events Media Uploads & Group Library Archive',
    summary:
      'Documents group and unit activities, uploads camp photos/videos/Drive links inside Events (which auto-archive into Library → Event Media by Year & Event), and accesses the Group Library.',
    access: [
      { module: 'Events & Camps', level: 'view', note: 'View all events & upload media/links to Event Google Drive folders' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse all resources & Event Media Archive (by Year, Event, Unit & Media Type)' },
      { module: 'Global Search (Ctrl+K)', level: 'full', note: 'Search events and archived media/documents across languages' },
      { module: 'Roster / Treasury / Pantry / Gear', level: 'none', note: 'Restricted to administrative/unit roles' },
    ],
    workflows: [
      {
        title: '1. Upload Event Photos & Media to Google Drive Archive',
        where: 'Bottom Nav → Events → Select Event → Documents Tab',
        steps: [
          'Open the event you are covering and switch to the Documents tab.',
          'Upload files or attach a Google Drive folder link—files auto-organize into Group → Troop → Event folders in Drive and appear in Library → Event Media.',
        ],
      },
      {
        title: '2. Browse & Search the Event Media Archive',
        where: 'Sidebar → Library & Archive → Event Media Tab',
        steps: [
          'Filter by Year, Event, or search by title/event name (supports English, French, Arabic & Arabizi).',
          'Open or share any Drive media link directly from the archive.',
        ],
      },
    ],
    tips: [
      'Always name uploaded albums/files clearly (e.g., "Day 2 Campfire Photos") so anyone can find them later in the Event Media Archive.',
    ],
  },
  {
    id: 'ka2ed_idare',
    title: 'Chef Administratif (Administrative Leader)',
    titleAr: 'القائد الإداري',
    badge: 'Administration',
    scope: 'Events & Library Archive',
    summary:
      'Supports administrative coordination around group events, documentation, and the shared Library & Event Media Archive (with full-text OCR search).',
    access: [
      { module: 'Events & Camps', level: 'view', note: 'View all events and attach/review administrative documents' },
      { module: 'Library & Archive (OCR)', level: 'view', note: 'Browse & full-text search group templates, manuals, circulars & Event Media Archive' },
      { module: 'Global Search (Ctrl+K)', level: 'full', note: 'Search events and inside archived PDFs/images in Arabic, French, English, or Arabizi' },
      { module: 'Roster / Treasury / Pantry / Gear', level: 'none', note: 'Restricted unless another role is also assigned' },
    ],
    workflows: [
      {
        title: '1. Find & Share Administrative Documents',
        where: 'Sidebar → Library & Archive (or Ctrl+K Global Search)',
        steps: [
          'Press Ctrl+K (or use Library Search) to search titles and extracted text inside PDFs and circular images (e.g., "etihad" finds "اتحاد").',
          'Use the Library tab for permanent forms/manuals, or Event Media to retrieve documents from past events by Year & Event.',
        ],
      },
      {
        title: '2. Review Event Schedules & Documents',
        where: 'Bottom Nav → Events',
        steps: [
          'Browse Upcoming Events (ordered nearest to latest) and Past Events.',
          'Open an event to check schedules, staff assignments, and attached Drive documents.',
        ],
      },
    ],
    tips: [
      'If you also need Roster or Attendance access, ask the Chef de Groupe to assign an additional role on your profile.',
    ],
  },
  {
    id: 'scout_member',
    title: 'Scout Member & Unit Patrol Officer',
    titleAr: 'كشاف / أمين سر أو صندوق أو تجهيزات وحدة',
    badge: 'Youth / Patrol Officer',
    scope: 'Personal Profile, Progression & Events (+ Assigned Unit Patrol Officer Module)',
    summary:
      'Standard youth/member view with access to personal profile, events, and Library & Archive. If assigned a Patrol Role (amin_serr, sandou2, or tejhizet) on their member record, unlocks unit-level Roster/Attendance, Unit Dues/Treasury, or Unit Equipment & Gear.',
    access: [
      { module: 'My Profile & Events', level: 'view', note: 'View your scout profile, rank, unit events & Library & Archive' },
      { module: 'If Patrol Role = amin_serr', level: 'unit', note: 'Unlocks Unit Youth Roster & Unit Attendance taking for your unit' },
      { module: 'If Patrol Role = sandou2', level: 'unit', note: 'Unlocks Troop Dues & Treasury tracking for your unit' },
      { module: 'If Patrol Role = tejhizet', level: 'unit', note: 'Unlocks Unit Equipment & Gear management for your unit' },
      { module: 'Global Search (Ctrl+K)', level: 'full', note: 'Search permitted events, library archive & assigned unit records' },
    ],
    workflows: [
      {
        title: '1. View Your Profile, Events & Library Resources',
        where: 'Sidebar → My Profile / My Events & Camps / Library & Archive',
        steps: [
          'Open My Profile to verify your scout rank, troop, patrol, and update your password.',
          'Open My Events & Camps to check upcoming activities, times, and locations.',
          'Open Library & Archive to read manuals, songs/chords, and group circulars.',
        ],
      },
      {
        title: '2. Carry Out Your Unit Patrol Officer Duties (If Assigned)',
        where: 'Bottom Nav / Sidebar (Unlocked Module)',
        steps: [
          'Unit Secretary (amin_serr): open Unit Attendance to record weekly presence, or Unit Youth Roster to check member info.',
          'Unit Treasurer (sandou2): open Troop Dues & Treasury to log monthly unit dues.',
          'Unit Quartermaster (tejhizet): open Unit Equipment & Gear to track unit locker gear.',
        ],
      },
    ],
    tips: [
      'Patrol officer permissions are tied directly to your Patrol Role—ask your Chef d\'Unité if your patrol role changes.',
    ],
  },
]

const ACCESS_BADGE: Record<RoleAccessItem['level'], { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  full: {
    label: 'Full Access',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: CheckCircle2,
  },
  unit: {
    label: 'Assigned Unit',
    cls: 'bg-teal-50 text-teal-800 border-teal-200',
    icon: Shield,
  },
  view: {
    label: 'Read-Only',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Eye,
  },
  none: {
    label: 'No Access',
    cls: 'bg-slate-100 text-slate-500 border-slate-200',
    icon: XCircle,
  },
}

export default function RolesGuideClient({ initialRoleId }: { initialRoleId?: string }) {
  const validInitial = ROLE_GUIDES.find((r) => r.id === initialRoleId)?.id || ROLE_GUIDES[0].id
  const [selectedId, setSelectedId] = useState<string>(validInitial)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (initialRoleId && ROLE_GUIDES.some((r) => r.id === initialRoleId)) {
      setSelectedId(initialRoleId)
    }
  }, [initialRoleId])

  const activeRole = ROLE_GUIDES.find((r) => r.id === selectedId) || ROLE_GUIDES[0]

  const handleSelectRole = (id: string) => {
    setSelectedId(id)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('role', id)
      window.history.replaceState({}, '', url.toString())
    }
  }

  const handleShareRole = async () => {
    if (typeof window === 'undefined') return
    const url = `${window.location.origin}/roles?role=${activeRole.id}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback ignored
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-[max(env(safe-area-inset-bottom),2rem)]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/login"
              className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 flex items-center justify-center text-slate-700 shrink-0"
              title="Back to Sign In"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base">⚜️</span>
                <h1 className="text-base sm:text-lg font-black text-slate-900 truncate">
                  Leader Roles & Onboarding Guide
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 truncate">
                Scouts des Cèdres • Groupe Saint Jean Marc
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleShareRole}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-800 hover:bg-teal-700 active:scale-95 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            <span>{copied ? 'Copied' : 'Share Role'}</span>
          </button>
        </div>

        {/* Horizontal Role Selector */}
        <div className="max-w-4xl mx-auto mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {ROLE_GUIDES.map((role) => {
            const active = role.id === activeRole.id
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => handleSelectRole(role.id)}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
                  active
                    ? 'bg-teal-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {role.title.split(' (')[0]}
              </button>
            )
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-4">
        {/* Role Hero Card */}
        <section className="bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-sm space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full bg-teal-700/80 text-teal-100 border border-teal-500/40">
              {activeRole.badge}
            </span>
            <span className="text-sm sm:text-base font-bold text-amber-300" dir="rtl">
              {activeRole.titleAr}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">{activeRole.title}</h2>
          <p className="text-sm font-bold text-teal-200">{activeRole.scope}</p>
          <p className="text-sm sm:text-base text-teal-50/95 leading-relaxed pt-1">
            {activeRole.summary}
          </p>
        </section>

        {/* Access Matrix */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-3.5">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-teal-800" />
            <h3 className="text-base sm:text-lg font-black text-slate-900">
              What You Have Access To
            </h3>
          </div>

          <div className="divide-y divide-slate-100">
            {activeRole.access.map((item) => {
              const badge = ACCESS_BADGE[item.level]
              const Icon = badge.icon
              return (
                <div
                  key={item.module}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm sm:text-base font-bold text-slate-900">
                      {item.module}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.note}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-bold self-start sm:self-center shrink-0 ${badge.cls}`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{badge.label}</span>
                  </span>
                </div>
              )
            })}
          </div>
        </section>

        {/* Step-by-Step Workflows */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-teal-800" />
            <h3 className="text-base sm:text-lg font-black text-slate-900">
              How To Do Your Core Tasks (Step-by-Step)
            </h3>
          </div>

          <div className="space-y-3.5">
            {activeRole.workflows.map((wf) => (
              <div
                key={wf.title}
                className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <h4 className="text-sm sm:text-base font-black text-slate-900">{wf.title}</h4>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-lg self-start">
                    <ChevronRight className="h-3.5 w-3.5" />
                    {wf.where}
                  </span>
                </div>
                <ol className="space-y-2 pl-5 list-decimal text-sm text-slate-700 leading-relaxed">
                  {wf.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        {/* First-Time Setup & Tips */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-600" />
            <h3 className="text-base sm:text-lg font-black text-slate-900">
              Role Tips & First-Time Setup
            </h3>
          </div>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5 leading-relaxed">
            {activeRole.tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
            <li>
              <strong>First Login:</strong> Sign in at{' '}
              <Link href="/login" className="text-teal-800 font-bold underline">
                /login
              </Link>{' '}
              with the temporary password given by your Group Leader and set your own password immediately.
            </li>
          </ul>
        </section>

        {/* Mobile App Install Card */}
        <section className="bg-teal-50/70 border border-teal-200 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-800 text-white flex items-center justify-center shrink-0">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="space-y-1 text-sm text-slate-700 leading-relaxed">
            <div className="font-black text-slate-900 text-base">Install as a Mobile App</div>
            <p>
              <strong>iPhone (Safari):</strong> Tap Share → <em>Add to Home Screen</em>.{' '}
              <strong>Android (Chrome):</strong> Tap ⋮ Menu → <em>Install app</em>. Then allow notifications when prompted.
            </p>
          </div>
        </section>
      </main>
    </div>
  )
}
