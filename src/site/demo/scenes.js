// The example calls and chats in the Byte and Bit demo. Made-up customers, labelled as examples on the page.
// `call` is also the script for the recordings: change a line here and re-run scripts/record-demo-calls.py.
export const SCENES = [
  {
    id: 'barber', label: 'Barbershop', when: 'Friday, 8:42 PM', why: 'You’re closed',
    call: [
      ['byte', 'Thanks for calling the shop! This is Byte, the AI receptionist. We’re closed right now, but I can still get you in. What do you need?'],
      ['caller', 'Hey, any chance I can get a fade tomorrow morning?'],
      ['byte', 'I’ve got ten thirty or eleven fifteen. Which one works?'],
      ['caller', 'Ten thirty. It’s Marcus.'],
      ['byte', 'You’re booked, Marcus. Ten thirty tomorrow for a fade. I’ll text you a reminder.']
    ],
    lead: ['New booking', 'Marcus, skin fade', 'Saturday, 10:30 AM'],
    chat: [
      ['visitor', 'how much for a cut and beard?'],
      ['bit', 'Cut and beard is $55 and takes about 45 minutes. Want in today?'],
      ['pick', ['4:00 PM', '5:30 PM']],
      ['bit', 'Done! {pick} today is yours. See you then.']
    ],
    chatLead: ['New booking', 'Cut and beard, $55', 'Today, {pick}'],
    ask: 'I run a barbershop. How would you help me?'
  },
  {
    id: 'dental', label: 'Dental office', when: 'Tuesday, 6:55 PM', why: 'The front desk went home',
    call: [
      ['byte', 'Thanks for calling the dental office. This is Byte, the AI receptionist. How can I help?'],
      ['caller', 'Hi, I chipped a tooth at dinner, and it kind of hurts.'],
      ['byte', 'Oh no, I’m sorry. There’s an urgent visit open at eight tomorrow morning. Do you want it?'],
      ['caller', 'Yes, please. It’s Dana.'],
      ['byte', 'You’re in at eight, Dana. I’ve flagged it as urgent, so the team will see it first thing.']
    ],
    lead: ['Urgent visit', 'Dana, chipped tooth', 'Wednesday, 8:00 AM'],
    chat: [
      ['visitor', 'do you take new patients?'],
      ['bit', 'We do! A first visit is a cleaning, x-rays and an exam. Mornings or afternoons?'],
      ['pick', ['Mornings', 'Afternoons']],
      ['bit', '{pick} it is. I’ve sent the front desk your request, and they’ll confirm the day.']
    ],
    chatLead: ['New patient', 'Cleaning, x-rays and exam', 'Prefers {pick}'],
    ask: 'I run a dental office. How would you help me?'
  },
  {
    id: 'restaurant', label: 'Restaurant', when: 'Friday, 7:20 PM', why: 'Middle of the rush',
    call: [
      ['byte', 'Thanks for calling the restaurant! This is Byte, the AI host. What can I do for you?'],
      ['caller', 'Do you have a table for six tonight? One of us can’t have gluten.'],
      ['byte', 'I can seat six at eight fifteen, and there’s a gluten-free menu. Should I hold it?'],
      ['caller', 'Perfect. It’s under Priya.'],
      ['byte', 'All set, Priya. Six people at eight fifteen, and the kitchen knows about the gluten.']
    ],
    lead: ['New reservation', 'Priya, party of 6', 'Tonight, 8:15 PM, gluten-free'],
    chat: [
      ['visitor', 'can you do lunch for an office of 20?'],
      ['bit', 'Yes! Trays start at $14 a person, and we need a day’s notice. Pickup or delivery?'],
      ['pick', ['Pickup', 'Delivery']],
      ['bit', '{pick}, got it. The kitchen has your request, and they’ll confirm the menu with you.']
    ],
    chatLead: ['Catering request', 'Lunch for 20, about $280', '{pick}'],
    ask: 'I run a restaurant. How would you help me?'
  },
  {
    id: 'contractor', label: 'Contractor', when: 'Monday, 11:05 AM', why: 'You’re up on a roof',
    call: [
      ['byte', 'Thanks for calling! This is Byte, the AI receptionist. The crew’s on a job, so I’m picking up. What’s going on?'],
      ['caller', 'My roof is leaking into the bedroom.'],
      ['byte', 'Okay, let’s get someone out there. What’s the address?'],
      ['caller', 'Fourteen Maple Street.'],
      ['byte', 'The earliest visit is two o’clock today, and it’s yours. I’m sending this to the crew right now.']
    ],
    lead: ['Urgent job', '14 Maple Street, roof leak', 'Today, 2:00 PM'],
    chat: [
      ['visitor', 'do you do free estimates?'],
      ['bit', 'We do. Is it a repair or a full replacement?'],
      ['pick', ['Repair', 'Full replacement']],
      ['bit', '{pick}, got it. I’ve sent it to the crew, and they’ll offer you a time for the estimate.']
    ],
    chatLead: ['Estimate request', '{pick}', 'Came in from your website'],
    ask: 'I’m a contractor. How would you help me?'
  },
  {
    id: 'law', label: 'Law firm', when: 'Sunday, 9:30 PM', why: 'Nobody’s in the office',
    call: [
      ['byte', 'Thanks for calling the law office. This is Byte, the AI receptionist. I can’t give legal advice, but I can get you to an attorney. What happened?'],
      ['caller', 'I got rear-ended on Friday, and the insurance company keeps calling me.'],
      ['byte', 'I’m sorry, that sounds stressful. There’s a consultation open tomorrow at nine. Does that work?'],
      ['caller', 'Yes. My name is Luis.'],
      ['byte', 'You’re booked, Luis. The attorney will have your notes before you talk.']
    ],
    lead: ['New consultation', 'Luis, car accident', 'Monday, 9:00 AM'],
    chat: [
      ['visitor', 'do I need a lawyer for a speeding ticket?'],
      ['bit', 'That’s one for an attorney to answer, and I can set that up. Call or video?'],
      ['pick', ['Call', 'Video']],
      ['bit', '{pick} works. I’ve sent the office your question, and they’ll confirm a time.']
    ],
    chatLead: ['Consultation request', 'Traffic ticket', 'Prefers {pick}'],
    ask: 'I run a law firm. How would you help me?'
  }
];
