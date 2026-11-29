// Placeholder data so the pages render. Replaced by a real database later.
module.exports = {
  customer: { name: 'Asha Patel', email: 'asha@example.com', points: 240, nextAt: 300, nextName: 'Free box of 12' },
  history: [
    { date: '2026-11-27', what: 'Code redeemed: Classic Biscuits 400g', pts: 20 },
    { date: '2026-11-20', what: 'Code redeemed: Masala Crackers 250g', pts: 15 },
    { date: '2026-11-14', what: 'Reward claimed: Tote bag', pts: -120 },
    { date: '2026-11-02', what: 'Code redeemed: Classic Biscuits 400g', pts: 20 }
  ],
  rewards: [
    { id: 1, name: 'Tote bag', cost: 120, stock: 40, active: true },
    { id: 2, name: 'Free box of 12', cost: 300, stock: 25, active: true },
    { id: 3, name: 'Steel lunch box', cost: 500, stock: 10, active: true },
    { id: 4, name: 'Factory tour for two', cost: 900, stock: 4, active: false }
  ],
  stats: { issued: 50000, redeemed: 18420, flagged: 6, customers: 2310 },
  recent: [
    { time: '10:42', customer: 'Asha Patel', product: 'Classic Biscuits 400g', result: 'Accepted' },
    { time: '10:39', customer: 'Ravi Shah', product: 'Masala Crackers 250g', result: 'Accepted' },
    { time: '10:31', customer: 'Unknown device', product: '-', result: 'Rejected: already used' },
    { time: '10:12', customer: 'Meena Joshi', product: 'Classic Biscuits 400g', result: 'Accepted' }
  ],
  batches: [
    { id: 'B-014', product: 'Classic Biscuits 400g', qty: 10000, redeemed: 4120, status: 'Active', created: '2026-11-01' },
    { id: 'B-015', product: 'Masala Crackers 250g', qty: 5000, redeemed: 0, status: 'Not yet shipped', created: '2026-11-24' },
    { id: 'B-011', product: 'Classic Biscuits 400g', qty: 10000, redeemed: 9870, status: 'Deactivated', created: '2026-08-10' }
  ],
  customers: [
    { name: 'Asha Patel', email: 'asha@example.com', points: 240, redemptions: 12, joined: '2026-08-14' },
    { name: 'Ravi Shah', email: 'ravi@example.com', points: 85, redemptions: 5, joined: '2026-09-02' },
    { name: 'Meena Joshi', email: 'meena@example.com', points: 610, redemptions: 31, joined: '2026-07-19' }
  ],
  flags: [
    { when: '2026-11-29 10:31', who: 'Unknown device', reason: 'Used code tried again (3 times in 2 min)', level: 'Medium' },
    { when: '2026-11-28 18:05', who: 'ravi@example.com', reason: '14 codes redeemed within 10 minutes', level: 'High' },
    { when: '2026-11-27 09:50', who: 'IP 103.x.x.x', reason: '40 wrong codes in an hour', level: 'High' }
  ]
};
