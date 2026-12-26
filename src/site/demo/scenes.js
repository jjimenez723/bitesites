// The example calls and chats in the Byte and Bit demo. Made-up customers, labelled as examples on the page.
// `call` is also the script for the recordings: change a line here and re-run scripts/record-demo-calls.py.
//
// `reason`, `byte`, `you` and `say` are the roles: why you would call, who Byte plays, who you play, and lines to try.
// `trade` and `id` go to the live agent, whose facts for each desk are in functions/front-desk.js. Keep the two in step.
export const SCENES = [
  {
    id: 'barber', label: 'Barbershop', when: 'Friday, 8:42 PM', why: 'You’re closed',
    reason: 'Book a haircut', byte: ['The receptionist', 'at a barbershop'], you: ['A customer', 'who wants a haircut'],
    say: ['Any chance I can get a fade tomorrow?', 'How much is a cut and beard?', 'Do you take walk-ins?'],
    business: 'the barbershop', trade: 'barbershop', hello: 'What can I do for you?',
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
    reason: 'Get a tooth looked at', byte: ['The front desk', 'at a dental office'], you: ['A patient', 'with a sore tooth'],
    say: ['I chipped a tooth. How soon can you see me?', 'Do you take new patients?', 'Does it cost a lot?'],
    business: 'the dental office', trade: 'dental office', hello: 'How can I help?',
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
    reason: 'Reserve a table', byte: ['The host', 'at a restaurant'], you: ['A guest', 'planning dinner'],
    say: ['Do you have a table for six tonight?', 'Is there anything gluten-free?', 'Can you do lunch for an office of 20?'],
    business: 'the restaurant', trade: 'restaurant', hello: 'What can I do for you?',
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
    reason: 'Get a repair quote', byte: ['The receptionist', 'at a contractor'], you: ['A homeowner', 'with a leaky roof'],
    say: ['My roof is leaking. Can someone come out?', 'Do you do free estimates?', 'How soon could you start?'],
    business: 'the roofing company', trade: 'roofing and repair contractor', hello: 'The crew’s out on a job, so I’m picking up. What’s going on?',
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
    reason: 'Ask for a consultation', byte: ['The intake desk', 'at a law firm'], you: ['A new client', 'who needs a lawyer'],
    say: ['I got rear-ended. Can I talk to someone?', 'Do I need a lawyer for a ticket?', 'What does a consultation cost?'],
    business: 'the law office', trade: 'law firm', hello: 'I can’t give legal advice, but I can get you to an attorney. What happened?',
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
  },
  {
    // The visitor's own. They type the name, so there is no recording and no example chat to play.
    id: 'own', label: 'Your business', reason: 'Type its name', byte: ['Your receptionist', 'at your business'], you: ['Your customer', 'calling you'],
    say: ['Are you open tomorrow?', 'How much do you charge?', 'Can I book something this week?'],
    business: '', trade: '', hello: 'How can I help?', ask: 'How would you help my business?'
  }
];
