import { createContext, useContext } from 'react';
export type Language = 'en' | 'my';
export const LanguageContext = createContext<Language>('en');
const my: Record<string, string> = {
  'Refreshing…': 'ပြန်တင်နေသည်…',
  'Attendance dates': 'တက်ရောက်မည့်ရက်များ',
  'All event dates': 'သင်တန်းပွဲ ရက်အားလုံး',
  'Choose specific dates': 'ရက်တချို့ ရွေးမည်',
  'Every date below will be included.': 'အောက်ပါရက်အားလုံး ပါဝင်မည်။',
  'Choose at least one date for this enrollment.':
    'ဤစာရင်းသွင်းမှုအတွက် အနည်းဆုံးတစ်ရက် ရွေးပါ။',
  'Attendance date': 'တက်ရောက်မည့်ရက်',
  'dates included': 'ရက် ပါဝင်သည်',
  'Confirm attendance': 'တက်ရောက်မှု အတည်ပြုမည်',
  'Change member': 'အသင်းဝင် ပြန်ရွေးမည်',
  'Select an event, then scan a QR or search for a member to check in.':
    'သင်တန်းပွဲရွေးပြီး QR စစ်ပါ သို့မဟုတ် အသင်းဝင်ရှာ၍ တက်ရောက်မှုမှတ်တမ်းတင်ပါ။',
  'Check-in method': 'တက်ရောက်မှု မှတ်တမ်းတင်နည်း',
  'Scan QR': 'QR စစ်မည်',
  'Manual check-in': 'ကိုယ်တိုင် မှတ်တမ်းတင်မည်',
  'Search members': 'အသင်းဝင် ရှာမည်',
  'Name, phone or member code': 'အမည်၊ ဖုန်း သို့မဟုတ် အသင်းဝင်ကုဒ်',
  'Only members enrolled for this event today are listed. Confirm their identity before checking in.':
    'ယနေ့ သင်တန်းပွဲအတွက် စာရင်းသွင်းထားသူများသာ ပြသသည်။ မှတ်တမ်းမတင်မီ လူမှန်ကြောင်း စစ်ဆေးပါ။',
  'Searching members…': 'အသင်းဝင် ရှာနေသည်…',
  'Retry search': 'ပြန်ရှာမည်',
  'Refresh members': 'အသင်းဝင်စာရင်း ပြန်တင်မည်',
  'Matching members': 'ကိုက်ညီသော အသင်းဝင်များ',
  'This event is full. New check-ins are unavailable.':
    'သင်တန်းပွဲ လူပြည့်နေပါပြီ။ ထပ်မံမှတ်တမ်းတင်၍ မရပါ။',
  'No eligible members found for this event today.':
    'ယနေ့ သင်တန်းပွဲအတွက် တက်ရောက်ခွင့်ရှိသူ မတွေ့ပါ။',
  'Select an event before searching for members.':
    'အသင်းဝင်မရှာမီ သင်တန်းပွဲ ရွေးပါ။',
  'Manual member search requires a training event. Use QR for this legacy event.':
    'အသင်းဝင်ရှာရန် သင်တန်းပွဲအသစ် လိုအပ်သည်။ ဤပွဲဟောင်းအတွက် QR ကို အသုံးပြုပါ။',
  'Manual check-in reason': 'ကိုယ်တိုင်မှတ်တမ်းတင်ရသည့် အကြောင်းရင်း',
  'e.g. QR unavailable; member identity confirmed at reception':
    'ဥပမာ — QR မရ၍ ဧည့်ကြိုနေရာတွင် လူမှန်ကြောင်း စစ်ဆေးပြီးပါပြီ။',
  'Confirming records attendance and uses one visit. Repeated check-ins do not charge again.':
    'အတည်ပြုလျှင် တက်ရောက်မှုမှတ်တမ်းတင်ပြီး တစ်ကြိမ်နုတ်မည်။ ထပ်တင်လျှင် ထပ်မနုတ်ပါ။',
  'Confirm manual check-in': 'ကိုယ်တိုင်မှတ်တမ်းတင်မှု အတည်ပြုမည်',
  'Result not confirmed. Retry this same check-in after reconnecting; do not create a new request.':
    'ရလဒ် မသေချာသေးပါ။ အင်တာနက်ပြန်ရလျှင် ဤလုပ်ဆောင်မှုကိုသာ ပြန်ကြိုးစားပါ။ အသစ်ထပ်မတင်ပါနှင့်။',
  'Retry same check-in': 'ဤမှတ်တမ်းတင်မှုကို ပြန်ကြိုးစားမည်',
  'You are offline. Reconnect, then retry this check-in.':
    'အင်တာနက် မရှိပါ။ ပြန်ချိတ်ပြီး ဤမှတ်တမ်းတင်မှုကို ပြန်ကြိုးစားပါ။',
  'The event date changed. Refresh events before checking in.':
    'သင်တန်းပွဲရက် ပြောင်းထားပါသည်။ မှတ်တမ်းမတင်မီ ပွဲစာရင်း ပြန်တင်ပါ။',
  Manual: 'ကိုယ်တိုင်မှတ်တမ်းတင်ခြင်း',
  'Category details': 'အမျိုးအစား အချက်အလက်',
  'Program details': 'အစီအစဉ် အချက်အလက်',
  'Event details': 'သင်တန်းပွဲ အချက်အလက်',
  'Who and what': 'အသင်းဝင်နှင့် အစီအစဉ်',
  'Validity & payment': 'သက်တမ်းနှင့် ငွေပေးချေမှု',
  '2–60 characters · must be unique.': 'စာလုံးရေ ၂–၆၀ · အမည်မထပ်ရပါ။',
  '3–100 characters · unique within the same category.':
    'စာလုံးရေ ၃–၁၀၀ · အမျိုးအစားတူအတွင်း အမည်မထပ်ရပါ။',
  'Max 300 characters · shown in program and event dropdowns.':
    'စာလုံးရေ ၃၀၀ အထိ · အစီအစဉ်နှင့် သင်တန်းပွဲ ရွေးချယ်ရာတွင် ပြသမည်။',
  'What belongs in this category?': 'ဒီအမျိုးအစားတွင် ဘာတွေပါဝင်သလဲ။',
  'e.g. Wellness': 'ဥပမာ — ကျန်းမာရေး',
  'e.g. Beginner Yoga': 'ဥပမာ — အခြေခံ ယောဂ',
  'e.g. Yoga Foundations — Batch A': 'ဥပမာ — အခြေခံ ယောဂ အတန်း A',
  'Options come from the Category module; no free text.':
    'အမျိုးအစားများ စာမျက်နှာမှ သတ်မှတ်ထားသော အမျိုးအစားကို ရွေးပါ။',
  'Inherited by every event of this program.':
    'ဤအစီအစဉ်၏ သင်တန်းပွဲအားလုံးတွင် ဆက်လက်အသုံးပြုမည်။',
  'Integer ≥ 1 · number of date slots events may offer. Existing enrollment allowances are retained.':
    '၁ နှင့်အထက် ကိန်းပြည့် · သင်တန်းပွဲ ရက်အရေအတွက်။ ရှိပြီးသားစာရင်းသွင်းမှု၏ အကြိမ်ရေ မပြောင်းပါ။',
  'Minimum 0 · two decimal places.': 'အနည်းဆုံး ၀ · ဒဿမ ၂ နေရာအထိ။',
  'Max 500 characters · shown in the Enrollment Programs list.':
    'စာလုံးရေ ၅၀၀ အထိ · စာရင်းသွင်းရာ အစီအစဉ်စာရင်းတွင် ပြသမည်။',
  'Short description shown to members…':
    'အသင်းဝင်များအတွက် အကျဉ်းချုပ်ဖော်ပြချက်…',
  'Stored in Change History and mirrored to the Audit Log.':
    'ပြောင်းလဲမှုမှတ်တမ်းနှင့် စစ်ဆေးမှုမှတ်တမ်းတွင် သိမ်းဆည်းမည်။',
  'Optional · stored in Change History and mirrored to the Audit Log.':
    'မဖြစ်မနေ မလိုပါ · ပြောင်းလဲမှုမှတ်တမ်းနှင့် စစ်ဆေးမှုမှတ်တမ်းတွင် သိမ်းဆည်းမည်။',
  'Explain why this record is being created or changed.':
    'ဤမှတ်တမ်းကို ဖန်တီးခြင်း သို့မဟုတ် ပြင်ဆင်ခြင်း အကြောင်းရင်းကို ရေးပါ။',
  'Filtered by the chosen category.':
    'ရွေးထားသည့် အမျိုးအစား၏ အစီအစဉ်များသာ ပြသသည်။',
  'Active programs only.': 'အသုံးပြုနေသော အစီအစဉ်များသာ ပြသသည်။',
  'Prefilled from program — editable.':
    'အစီအစဉ်၏ ဈေးနှုန်းကို ဖြည့်ထားသည် · ပြင်နိုင်သည်။',
  'Prefilled from program': 'အစီအစဉ်မှ အလိုအလျောက်ဖြည့်မည်',
  'Shown and required when Attendance Type is Offline.':
    'လူကိုယ်တိုင် တက်ရောက်ရသောအခါ နေရာလိပ်စာ ထည့်ရန်လိုသည်။',
  'Shown and required for Online or Zoom events.':
    'Online သို့မဟုတ် Zoom အတွက် အစည်းအဝေးလင့်ခ် ထည့်ရန်လိုသည်။',
  'Building, street, city': 'အဆောက်အအုံ၊ လမ်း၊ မြို့',
  'At least one admin must be assigned; only assigned admins can scan and check in this event.':
    'အနည်းဆုံး စီမံသူတစ်ဦး သတ်မှတ်ပါ။ သတ်မှတ်ထားသည့် စီမံသူများသာ QR စစ်၍ တက်ရောက်မှု မှတ်တမ်းတင်နိုင်သည်။',
  'Dates — slots from the program’s eligible count':
    'ရက်များ — အစီအစဉ်မှ သတ်မှတ်ထားသော အရေအတွက်',
  'Each date defaults to the event address and time; change a row to override it.':
    'ရက်တစ်ခုချင်းသည် သင်တန်းပွဲ၏ နေရာနှင့်အချိန်ကို အသုံးပြုမည်။ လိုအပ်သည့် ရက်ကို သီးခြားပြင်နိုင်သည်။',
  'Disabled members are excluded.': 'ပိတ်ထားသော အသင်းဝင်များ မပါဝင်ပါ။',
  'Search by code, real name, social name or phone':
    'ကုဒ်၊ အမည်ရင်း၊ လူမှုကွန်ရက်အမည် သို့မဟုတ် ဖုန်းဖြင့် ရှာပါ',
  'Only events belonging to the selected program are listed.':
    'ရွေးထားသည့် အစီအစဉ်၏ သင်တန်းပွဲများသာ ပြသသည်။',
  'Defaults to today.': 'ယနေ့ရက်ကို အလိုအလျောက်ဖြည့်ထားသည်။',
  'Must be on or after the start date.':
    'စတင်ရက်နှင့် တူရမည် သို့မဟုတ် နောက်ကျရမည်။',
  'Prefilled from event — editable.':
    'သင်တန်းပွဲ၏ ဈေးနှုန်းကို ဖြည့်ထားသည် · ပြင်နိုင်သည်။',
  'Optional · max 500 characters · visible to admins only.':
    'မဖြစ်မနေ မလိုပါ · စာလုံးရေ ၅၀၀ အထိ · စီမံသူများသာ မြင်နိုင်သည်။',
  'Internal notes for admins…': 'စီမံသူများအတွက် သီးသန့်မှတ်ချက်…',
  'Start time': 'စတင်ချိန်',
  'End time': 'ပြီးဆုံးချိန်',
  'End time must be after start time.':
    'ပြီးဆုံးချိန်သည် စတင်ချိန်ထက် နောက်ကျရပါမည်။',
  'Select at least one attendance type.':
    'အနည်းဆုံး တက်ရောက်မှုအမျိုးအစား တစ်ခု ရွေးပါ။',
  'Attendance type': 'တက်ရောက်မှုအမျိုးအစား',
  'Event time': 'သင်တန်းပွဲအချိန်',
  'Location address': 'နေရာလိပ်စာ',
  Screenshot: 'ငွေလွှဲပြေစာပုံ',
  'Bank Transfer': 'ဘဏ်ငွေလွှဲ',
  'Payment method': 'ငွေပေးချေနည်း',
  'Inherited from the program.': 'အစီအစဉ်မှ အလိုအလျောက်ရယူထားသည်။',
  'Myanmar time (Asia/Yangon).': 'မြန်မာစံတော်ချိန် (Asia/Yangon)။',

  'No results found.': 'ရှာဖွေမှုနှင့် ကိုက်ညီသည့်အချက်အလက် မတွေ့ပါ။',
  'Phone number or email': 'ဖုန်းနံပါတ် သို့မဟုတ် အီးမေးလ်',
  'Sign in with your phone number or email and password.':
    'ဖုန်းနံပါတ် သို့မဟုတ် အီးမေးလ်နှင့် စကားဝှက်ဖြင့် ဝင်ပါ။',
  'Unable to sign in. Check your phone number or email and password, then try again.':
    'ဝင်၍မရပါ။ ဖုန်းနံပါတ် သို့မဟုတ် အီးမေးလ်နှင့် စကားဝှက်ကို စစ်ပြီး ပြန်ကြိုးစားပါ။',
  Trash: 'အမှိုက်ပုံး',
  'Restore or permanently delete programs moved to Trash.':
    'အမှိုက်ပုံးထဲရှိ အစီအစဉ်များကို ပြန်ယူနိုင်သည် သို့မဟုတ် အပြီးဖျက်နိုင်သည်။',
  'Move to Trash': 'ဖျက်ရန် ဖယ်ထားမည်',
  'Restore from Trash': 'ပြန်ယူမည်',
  'Delete permanently': 'အပြီးဖျက်မည်',
  'This action cannot be undone.': 'ဤလုပ်ဆောင်ချက်ကို ပြန်ပြင်၍ မရပါ။',
  'Existing memberships and meetup events are retained.':
    'ရှိပြီးသား အသင်းဝင်မှုနှင့် တွေ့ဆုံပွဲမှတ်တမ်းများကို ဆက်လက်သိမ်းထားပါမည်။',
  'This program is linked to memberships or meetup events.':
    'ဤအစီအစဉ်ကို အသင်းဝင်မှု သို့မဟုတ် တွေ့ဆုံပွဲတစ်ခုနှင့် ချိတ်ထားပါသည်။',
  'Program permanently deleted.': 'အစီအစဉ်ကို အပြီးဖျက်ပြီးပါပြီ။',
  'Program moved to Trash.': 'အစီအစဉ်ကို ဖျက်ရန် ဖယ်ထားပြီးပါပြီ။',
  'Program restored from Trash.': 'အစီအစဉ်ကို ပြန်ယူပြီးပါပြီ။',
  'Your memberships, visits and attendance in one place.':
    'သင်၏ အသင်းဝင်မှု၊ လက်ကျန်အကြိမ်နှင့် တက်ရောက်မှုများကို ဤနေရာတွင် ကြည့်နိုင်ပါသည်။',
  'Show this QR to admin at your meetup.':
    'တွေ့ဆုံပွဲတွင် ဤ QR ကို ဝန်ထမ်းအား ပြပါ။',
  'No membership assigned yet. Please contact MOE.':
    'အသင်းဝင်မှု မသတ်မှတ်ရသေးပါ။ MOE သို့ ဆက်သွယ်ပါ။',
  'No attendance records yet.': 'တက်ရောက်မှု မှတ်တမ်း မရှိသေးပါ။',
  'Load more': 'ထပ်ကြည့်မည်',
  'QR temporarily unavailable': 'QR ကို ယာယီ မရနိုင်ပါ',

  'Select an account': 'အကောင့် ရွေးပါ',
  'Select an available program': 'အသုံးပြုနိုင်သော အစီအစဉ် ရွေးပါ',
  'Search if your program is not in the first 100 results.':
    'ပထမရလဒ် ၁၀၀ တွင် မတွေ့ပါက အစီအစဉ်အမည်ဖြင့် ရှာပါ။',
  'Select a program to see its quota.': 'အကြိမ်ရေကို ကြည့်ရန် အစီအစဉ် ရွေးပါ။',
  'No unused visits are carried forward. Both dates must be entered explicitly.':
    'မသုံးရသေးသော အကြိမ်များကို နောက်ကာလသို့ မသယ်ဆောင်ပါ။ စရက်နှင့် ဆုံးရက် နှစ်ခုလုံး ထည့်ပါ။',
  'Choose an account and program, then enter both dates yourself.':
    'အကောင့်နှင့် အစီအစဉ် ရွေးပြီး စရက်နှင့် ဆုံးရက်ကို ထည့်ပါ။',

  'Memberships can only be assigned or renewed for member accounts.':
    'အသင်းဝင်အကောင့်များအတွက်သာ အသင်းဝင်ကာလ သတ်မှတ်ခြင်း သို့မဟုတ် သက်တမ်းတိုးခြင်း လုပ်နိုင်ပါသည်။',
  'Showing up to 20 enabled members. Search to find another member.':
    'အသုံးပြုနိုင်သော အသင်းဝင် ၂၀ ဦးအထိ ပြထားပါသည်။ အခြားအသင်းဝင်ကို ရှာဖွေပါ။',

  'Cancel attendance': 'တက်ရောက်မှု ပယ်ဖျက်ရန်',
  'Attendance cancelled': 'တက်ရောက်မှု ပယ်ဖျက်ပြီးပါပြီ',
  'Already cancelled': 'ပယ်ဖျက်ပြီးဖြစ်ပါသည်',
  'One visit was restored to the original membership.':
    'မူလအသင်းဝင်ကာလသို့ တစ်ကြိမ် ပြန်ပေါင်းပြီးပါပြီ။',
  'Previously cancelled. No additional visit was restored.':
    'အရင်က ပယ်ဖျက်ပြီးဖြစ်ပါသည်။ တစ်ကြိမ် ထပ်မပေါင်းပါ။',
  'Cancelled by': 'ပယ်ဖျက်သူ',
  'Cancel this attendance and restore one visit to its original membership. The history will be retained.':
    'ဤတက်ရောက်မှုကို ပယ်ဖျက်ပြီး မူလအသင်းဝင်ကာလသို့ တစ်ကြိမ် ပြန်ပေါင်းပါမည်။ မှတ်တမ်းကို ဆက်ထိန်းထားပါမည်။',
  'Restoring a visit does not extend or reactivate an expired or cancelled membership.':
    'တစ်ကြိမ်ပြန်ပေါင်းခြင်းသည် သက်တမ်းတိုးခြင်း သို့မဟုတ် ပယ်ဖျက်ပြီးအသင်းဝင်ကာလကို ပြန်ဖွင့်ခြင်း မဟုတ်ပါ။',
  'Cancellation reason': 'ပယ်ဖျက်ရသည့်အကြောင်းရင်း',
  'Result not confirmed. Retry this cancellation; a visit can only be restored once.':
    'ရလဒ် မအတည်ပြုနိုင်သေးပါ။ ဤပယ်ဖျက်မှုကို ပြန်စမ်းပါ။ တစ်ကြိမ်သာ ပြန်ပေါင်းနိုင်ပါသည်။',
  'Retry cancellation': 'ပယ်ဖျက်မှု ပြန်စမ်းမည်',
  'Confirm cancellation': 'ပယ်ဖျက်မှု အတည်ပြုမည်',

  'Choose a event': 'တွေ့ဆုံပွဲ ရွေးပါ',

  'Backfill attendance': 'တက်ရောက်မှု နောက်ကြောင်းပြန်ဖြည့်ရန်',
  'Record actual historical attendance. One available visit is deducted only after confirmation.':
    'အမှန်တကယ် တက်ရောက်ခဲ့မှုကို ပြန်ဖြည့်ပါ။ အတည်ပြုပြီးမှ လက်ကျန်တစ်ကြိမ် လျှော့ပါမည်။',
  'Backfill saved': 'နောက်ကြောင်းပြန်ဖြည့်ပြီးပါပြီ',
  'Original attendance was cancelled': 'မူလတက်ရောက်မှုကို ပယ်ဖျက်ပြီးဖြစ်ပါသည်',
  'Duplicate requests do not deduct another visit.':
    'ထပ်တင်သော request များအတွက် တစ်ကြိမ် ထပ်မလျှော့ပါ။',
  'Find events': 'တွေ့ဆုံပွဲ ရှာမည်',
  'More events': 'နောက်ထပ် တွေ့ဆုံပွဲများ',
  'No events found for this date. Adjust the date or search.':
    'ဤရက်တွင် တွေ့ဆုံပွဲ မတွေ့ပါ။ ရက် သို့မဟုတ် ရှာဖွေမှုကို ပြင်ပါ။',
  'Search accounts': 'အကောင့် ရှာရန်',
  'Find accounts': 'အကောင့် ရှာမည်',
  'More accounts': 'နောက်ထပ် အကောင့်များ',
  'Choose an account': 'အကောင့် ရွေးပါ',
  'No accounts match this search.': 'ရှာဖွေမှုနှင့် ကိုက်ညီသော အကောင့် မရှိပါ။',
  'Attendance time (Myanmar)': 'တက်ရောက်ချိန် (မြန်မာစံတော်ချိန်)',
  'Eligibility uses the selected historical date and current remaining visits. Closed events are allowed.':
    'အကျုံးဝင်မှုကို ရွေးထားသော အရင်ရက်နှင့် လက်ရှိလက်ကျန်ဖြင့် စစ်ပါမည်။ ပိတ်ထားသောပွဲကိုလည်း ဖြည့်နိုင်ပါသည်။',
  'Result not confirmed. Retry the same backfill to avoid recording it twice.':
    'ရလဒ် မအတည်ပြုနိုင်သေးပါ။ နှစ်ကြိမ်မဖြစ်စေရန် ဤဖြည့်သွင်းမှုကိုသာ ပြန်စမ်းပါ။',
  'Retry same backfill': 'ဤဖြည့်သွင်းမှုကို ပြန်စမ်းမည်',
  'Save backfill': 'နောက်ကြောင်းပြန်ဖြည့်မည်',
  'Backfill requires a historical event and matching attendance date in Myanmar time.':
    'အရင်ရက် တွေ့ဆုံပွဲနှင့် မြန်မာစံတော်ချိန်အရ ကိုက်ညီသော တက်ရောက်ရက် လိုပါသည်။',
  'This request ID was already used for a different operation.':
    'ဤ request ID ကို အခြားလုပ်ဆောင်မှုအတွက် သုံးပြီးဖြစ်ပါသည်။',
  Done: 'ပြီးပြီ',

  Status: 'အခြေအနေ',
  'Records on this page': 'ဤစာမျက်နှာရှိ မှတ်တမ်းများ',

  'Meetup dates use Myanmar time. Live check-ins require an open event on its meetup date.':
    'တွေ့ဆုံရက်များသည် မြန်မာစံတော်ချိန်ဖြစ်ပါသည်။ စကင်ဖတ်ရန် တွေ့ဆုံရက် ဖြစ်ရမည်ဖြစ်ပြီး ပွဲဖွင့်ထားရပါမည်။',
  'Closing prevents new check-ins. Existing records are retained.':
    'ပိတ်ထားပါက တက်ရောက်မှုအသစ် မမှတ်တမ်းတင်နိုင်ပါ။ ရှိပြီးမှတ်တမ်းများ ဆက်ရှိပါမည်။',
  'Opening does not record attendance. Live scanning is restricted to the meetup date.':
    'ပွဲဖွင့်ရုံဖြင့် တက်ရောက်မှု မမှတ်တမ်းတင်ပါ။ တွေ့ဆုံရက်တွင်သာ စကင်ဖတ်နိုင်ပါသည်။',
  'Choose an event in the QR scanner to record attendance.':
    'တက်ရောက်မှုမှတ်တမ်းတင်ရန် QR စကင်နာတွင် တာဝန်ပေးထားသော တွေ့ဆုံပွဲကို ရွေးပါ။',

  'Attendance history': 'တက်ရောက်မှု မှတ်တမ်း',
  'Review check-ins and retained corrections. Dates use Myanmar time.':
    'တက်ရောက်မှုနှင့် ပြင်ဆင်မှုမှတ်တမ်းများကို ကြည့်ပါ။ ရက်စွဲများသည် မြန်မာစံတော်ချိန် ဖြစ်ပါသည်။',
  'Name, member number, program or event':
    'အမည်၊ အသင်းဝင်နံပါတ်၊ အစီအစဉ် သို့မဟုတ် တွေ့ဆုံပွဲ',
  Method: 'မှတ်တမ်းတင်နည်း',
  'All methods': 'နည်းလမ်းအားလုံး',
  Effective: 'အကျုံးဝင်',
  Scan: 'စကင်ဖတ်ခြင်း',
  Backfill: 'နောက်ကြောင်းပြန် ဖြည့်ခြင်း',
  'Apply filters': 'စစ်ထုတ်မည်',
  'Clear filters': 'စစ်ထုတ်မှု ရှင်းမည်',
  'No attendance matches these filters.':
    'ဤစစ်ထုတ်မှုနှင့် ကိုက်ညီသော တက်ရောက်မှု မရှိပါ။',
  'Program / event': 'အစီအစဉ် / တွေ့ဆုံပွဲ',
  'Attendance time': 'တက်ရောက်ချိန်',
  'Recorded by': 'မှတ်တမ်းတင်သူ',
  Cancellation: 'ပယ်ဖျက်မှု',

  'Camera access requires HTTPS or localhost. You can scan an image instead.':
    'ကင်မရာအတွက် HTTPS သို့မဟုတ် localhost လိုပါသည်။ QR ပုံကို ဖတ်နိုင်ပါသည်။',
  'Choose a PNG or JPEG image smaller than 10 MB.':
    '10 MB ထက်ငယ်သော PNG သို့မဟုတ် JPEG ပုံကို ရွေးပါ။',
  'No readable QR was found in this image.':
    'ဤပုံတွင် ဖတ်ရှုနိုင်သော QR မတွေ့ပါ။',
  'Unable to start the camera. Check permissions or scan an image.':
    'ကင်မရာ ဖွင့်၍ မရပါ။ ခွင့်ပြုချက်ကို စစ်ပါ သို့မဟုတ် QR ပုံကို ရွေးပါ။',
  'No camera was found. You can scan an image instead.':
    'ကင်မရာ မတွေ့ပါ။ QR ပုံကို ဖတ်နိုင်ပါသည်။',
  'Camera permission was denied. Allow access or scan an image.':
    'ကင်မရာ အသုံးပြုခွင့် မရပါ။ ခွင့်ပြုပါ သို့မဟုတ် QR ပုံကို ရွေးပါ။',
  'Result not confirmed. Retry this same scan after reconnecting; do not create a new request.':
    'ရလဒ်ကို အတည်မပြုနိုင်သေးပါ။ အင်တာနက် ပြန်ရပါက ဤ scan ကိုသာ ပြန်စစ်ပါ။',
  'Verify the person matches the member name and number. Live scanning is limited to the event meetup date.':
    'Member အမည်နှင့် နံပါတ်ကို လူနှင့် တိုက်စစ်ပါ။ တွေ့ဆုံမည့်ရက်တွင်သာ တိုက်ရိုက် စကင်ဖတ်နိုင်ပါသည်။',
  'Showing up to 100 open events for today in Myanmar time. Search to narrow the list.':
    'မြန်မာစံတော်ချိန် ယနေ့အတွက် ဖွင့်ထားသည့် တွေ့ဆုံပွဲ ၁၀၀ အထိ ပြထားပါသည်။ ရှာဖွေ၍ ရွေးနိုင်ပါသည်။',
  'No open events for today. Ask Admin to create, open or assign an event.':
    'ယနေ့အတွက် ဖွင့်ထားသော တွေ့ဆုံပွဲ မရှိပါ။ Admin ကို ဆက်သွယ်ပါ။',
  'This event is no longer available to you.':
    'ဤတွေ့ဆုံပွဲကို သင် ဝင်ခွင့်မရှိတော့ပါ။',
  'No visits remain for this membership.':
    'ဤ membership တွင် တက်ရောက်ခွင့် မကျန်တော့ပါ။',
  'No eligible membership for this event.':
    'ဤတွေ့ဆုံပွဲအတွက် အသုံးပြုနိုင်သော membership မရှိပါ။',
  'Live check-in is only available on the meetup date.':
    'တွေ့ဆုံမည့်ရက်တွင်သာ တိုက်ရိုက် စကင်ဖတ်နိုင်ပါသည်။',
  'This event is closed.': 'ဤတွေ့ဆုံပွဲကို ပိတ်ထားပါသည်။',
  'This account cannot check in.':
    'ဤ account ဖြင့် တက်ရောက်မှု မမှတ်တမ်းတင်နိုင်ပါ။',
  'This QR is invalid or has been replaced.':
    'QR မမှန်ပါ သို့မဟုတ် အသစ်ပြန်ထုတ်ထားပါသည်။',
  'You are offline. Reconnect before scanning.':
    'အင်တာနက် မရှိပါ။ စကင်မဖတ်မီ ပြန်ချိတ်ပါ။',
  'You are offline. Reconnect, then retry this scan.':
    'အင်တာနက် မရှိပါ။ ပြန်ချိတ်ပြီး ဤ scan ကို ပြန်စစ်ပါ။',
  'You are offline. No new check-in can be confirmed.':
    'အင်တာနက် မရှိပါ။ တက်ရောက်မှု အသစ်ကို အတည်မပြုနိုင်ပါ။',
  'Retry same scan': 'ဤ scan ကို ပြန်စစ်မည်',
  'A decoded QR becomes a check-in only after the server confirms it.':
    'Server က အတည်ပြုပြီးမှ တက်ရောက်မှုအဖြစ် မှတ်တမ်းတင်ပါသည်။',
  'Ready to scan': 'စကင်ဖတ်ရန် အဆင်သင့်',
  'Saved result recovered. This retry did not charge again.':
    'သိမ်းပြီးသား ရလဒ်ကို ပြန်ရပါပြီ။ အကြိမ်ရေ ထပ်မလျှော့ပါ။',
  'Original check-in shown. No extra visit was charged.':
    'မူလတက်ရောက်ချိန်ကို ပြထားပါသည်။ အကြိမ်ရေ ထပ်မလျှော့ပါ။',
  'Visits remaining': 'လက်ကျန် တက်ရောက်ခွင့်',
  'Check-in cancelled': 'တက်ရောက်မှု ပယ်ဖျက်ထားသည်',
  'Already checked in': 'တက်ရောက်မှု မှတ်တမ်းတင်ပြီးသား',
  'Check-in confirmed': 'တက်ရောက်မှု အတည်ပြုပြီး',
  'Confirming check-in…': 'တက်ရောက်မှု အတည်ပြုနေသည်…',
  'Images are decoded on this device and are not uploaded.':
    'QR ပုံကို ဤစက်တွင်သာ ဖတ်ပြီး server သို့ မတင်ပါ။',
  'Reading QR…': 'QR ဖတ်နေသည်…',
  'QR image': 'QR ပုံ',
  'Select an open event for today before choosing a QR image.':
    'QR ပုံမရွေးမီ ယနေ့ ဖွင့်ထားသော တွေ့ဆုံပွဲတစ်ခုကို ရွေးပါ။',
  'Stop the camera before choosing a QR image.':
    'QR ပုံမရွေးမီ ကင်မရာကို ပိတ်ပါ။',
  'Or scan a QR image': 'သို့မဟုတ် QR ပုံကို ဖတ်မည်',
  'Start camera': 'ကင်မရာ ဖွင့်မည်',
  'Stop camera': 'ကင်မရာ ပိတ်မည်',
  'Waiting for camera permission…': 'ကင်မရာ ခွင့်ပြုချက်ကို စောင့်နေသည်…',
  'Camera is off': 'ကင်မရာ ပိတ်ထားသည်',
  'Camera preview': 'ကင်မရာ မြင်ကွင်း',
  'Refresh events': 'တွေ့ဆုံပွဲများ ပြန်ယူမည်',
  'Select an event': 'တွေ့ဆုံပွဲ ရွေးပါ',
  'Loading events…': 'တွေ့ဆုံပွဲများ ရယူနေသည်…',
  Event: 'တွေ့ဆုံပွဲ',
  'Find a event': 'တွေ့ဆုံပွဲ ရှာရန်',
  'Select a meetup, then scan a member QR to record attendance.':
    'တွေ့ဆုံပွဲ ရွေးပြီး Member QR ကို ဖတ်၍ တက်ရောက်မှု မှတ်တမ်းတင်ပါ။',
  'The request timed out. Check whether your change was saved before trying again.':
    'စောင့်ဆိုင်းချိန် ကျော်လွန်သွားပါပြီ။ ပြန်မလုပ်မီ သင့်ပြောင်းလဲမှု သိမ်းပြီးသားလား အရင်စစ်ပါ။',
  'The request took too long. Please try again.':
    'စောင့်ဆိုင်းချိန် ကျော်လွန်သွားပါပြီ။ ပြန်ကြိုးစားပါ။',
  'This is taking a little longer than expected.':
    'ပုံမှန်ထက် အနည်းငယ် ပိုကြာနေပါသည်။',
  'Replacing QR…': 'QR အသစ်ပြန်ထုတ်နေသည်…',
  'Updating password…': 'Password ပြောင်းနေသည်…',
  'Creating account…': 'Account ဖွင့်နေသည်…',
  'Signing out…': 'ထွက်နေသည်…',
  'Signing in…': 'ဝင်နေသည်…',
  'Saving…': 'သိမ်းနေသည်…',
  'Loading admin…': 'ဝန်ထမ်းများ ရယူနေသည်…',
  'Loading…': 'ရယူနေသည်…',
  'Enter your name, a valid Myanmar phone number and a password of 8–128 characters.':
    'နာမည်၊ မှန်ကန်သည့် မြန်မာဖုန်းနံပါတ်နှင့် စာလုံးရေ ၈ မှ ၁၂၈ အထိ password ထည့်ပါ။',
  'Unable to create your account. Check your details. If you already have an account, use the member app or contact MOE.':
    'Account ဖွင့်၍ မရပါ။ အချက်အလက်များ ပြန်စစ်ပါ။ Account ရှိပြီးသားဆိုပါက Member app ကို သုံးပါ သို့မဟုတ် MOE ကို ဆက်သွယ်ပါ။',
  'Members can create an account here or use the MOE member app.':
    'Member များ ဤနေရာတွင် account ဖွင့်နိုင်ပြီး MOE member app ကိုလည်း သုံးနိုင်ပါသည်။',
  'Use the MOE member app to view your QR and membership. Admin will assign your program separately.':
    'QR နှင့် membership ကြည့်ရန် MOE member app ကို အသုံးပြုပါ။ Admin က သင့် Program ကို သီးခြားသတ်မှတ်ပေးပါမည်။',
  'Your member account has been created. Use the member app to view your QR and membership.':
    'Member account ဖွင့်ပြီးပါပြီ။ QR နှင့် membership ကြည့်ရန် Member app ကို အသုံးပြုပါ။',
  'Member account ready': 'Member account အဆင်သင့်ဖြစ်ပါပြီ',
  'Creating an account does not assign a membership. Admin will assign your program separately.':
    'Account ဖွင့်ရုံဖြင့် membership မရသေးပါ။ Admin က သင့် Program ကို သီးခြားသတ်မှတ်ပေးပါမည်။',
  'Enter your full name.': 'သင့်အမည်အပြည့်အစုံကို ထည့်ပါ။',
  'Use 8–128 characters.': 'စာလုံးရေ ၈ မှ ၁၂၈ အထိ သုံးပါ။',
  'Confirm password': 'Password အတည်ပြုရန်',
  'Join with your name, Myanmar phone number and password.':
    'နာမည်၊ မြန်မာဖုန်းနံပါတ်နှင့် password ဖြင့် account ဖွင့်ပါ။',
  'Create member account': 'Member account ဖွင့်မည်',
  Continue: 'ရှေ့ဆက်မည်',
  'The page you requested does not exist.':
    'သင်တောင်းဆိုသည့် စာမျက်နှာ မရှိပါ။',
  'Page not found': 'စာမျက်နှာ မတွေ့ပါ',
  'Sign in with another account': 'အခြား account ဖြင့် ဝင်မည်',
  'Open member app': 'Member app ဖွင့်မည်',
  'Members sign in and sign up through the MOE member app.':
    'Member များသည် MOE member app တွင် Login နှင့် Sign up လုပ်နိုင်ပါသည်။',
  'Sign in or sign up through the MOE mobile app or member website provided by your team.':
    'MOE mobile app သို့မဟုတ် သင့်အဖွဲ့မှ ပေးထားသော Member website တွင် Login သို့မဟုတ် Sign up လုပ်ပါ။',
  'This console is for administrators and admin. Your account is a member account.':
    'ဤ console သည် Admin နှင့် Admin အတွက် ဖြစ်ပါသည်။ သင့် account သည် Member account ဖြစ်ပါသည်။',
  'Use the member app': 'Member app ကို အသုံးပြုပါ',
  'The previous QR will stop working. Memberships, visits and login sessions remain unchanged.':
    'QR အဟောင်းကို အသုံးပြု၍ မရတော့ပါ။ အသင်းဝင်မှု၊ လက်ကျန်အကြိမ်ရေနှင့် login session များ မပြောင်းလဲပါ။',
  'Showing this QR does not confirm attendance. Admin will check your eligibility when scanning is available.':
    'ဤ QR ပြထားရုံဖြင့် တက်ရောက်မှု မမှတ်တမ်းတင်ပါ။ စကင်ဖတ်ခြင်း ရရှိချိန်တွင် ဝန်ထမ်းက သင့်ဝင်ခွင့်ကို စစ်ဆေးပါမည်။',
  'If Admin replaces your QR, refresh this page. Your previous QR will no longer work.':
    'Admin က QR အသစ်ပြန်ထုတ်ပါက ဤစာမျက်နှာကို ပြန်ဖွင့်ပါ။ QR အဟောင်းကို အသုံးပြု၍ မရတော့ပါ။',
  'Available even without an assigned membership.':
    'အသင်းဝင်မှု မသတ်မှတ်ရသေးလည်း QR ရရှိပါသည်။',
  'Your account has one personal QR across all programs.':
    'အစီအစဉ်အားလုံးအတွက် ကိုယ်ပိုင် QR တစ်ခုတည်းကို အသုံးပြုပါသည်။',
  'Recent QR changes': 'လတ်တလော QR ပြောင်းလဲမှုများ',
  'QR version': 'QR ဗားရှင်း',
  'Refresh QR': 'QR ပြန်ယူမည်',
  'Regenerate QR': 'QR အသစ်ပြန်ထုတ်မည်',
  'Personal QR': 'ကိုယ်ပိုင် QR',
  'Meetup dates use Myanmar time. QR scanning and attendance recording are coming next.':
    'တွေ့ဆုံမည့်ရက်ကို မြန်မာစံတော်ချိန်ဖြင့် သတ်မှတ်ပါသည်။ QR စကင်ဖတ်ခြင်းနှင့် တက်ရောက်မှုမှတ်တမ်းကို နောက်အဆင့်တွင် ထည့်ပါမည်။',
  'Ask your administrator to assign you to an event.':
    'တွေ့ဆုံပွဲတာဝန်ပေးရန် Admin ကို ဆက်သွယ်ပါ။',
  'Organise meetups and manage admin access.':
    'တွေ့ဆုံပွဲများနှင့် ဝန်ထမ်းဝင်ခွင့်ကို စီမံပါ။',
  'Only events currently assigned to you are shown.':
    'သင့်ကို တာဝန်ပေးထားသည့် တွေ့ဆုံပွဲများကိုသာ ပြထားပါသည်။',
  'No current admin access': 'လက်ရှိ ဝန်ထမ်းအဖြစ် ဝင်ခွင့်မရှိ',
  'Load more admin': 'နောက်ထပ် ဝန်ထမ်းများကြည့်ရန်',
  'No enabled admin found': 'အသုံးပြုနိုင်သော ဝန်ထမ်း မတွေ့ပါ',
  'No admin assigned': 'ဝန်ထမ်း မသတ်မှတ်ရသေး',
  'Clear dates': 'ရက်စွဲများ ဖျက်မည်',
  'To date': 'ပြီးဆုံးရက်အထိ',
  'From date': 'စတင်ရက်မှ',
  'No events found': 'တွေ့ဆုံပွဲ မတွေ့ပါ',
  'All events': 'တွေ့ဆုံပွဲအားလုံး',
  'Event or program name': 'တွေ့ဆုံပွဲ သို့မဟုတ် အစီအစဉ်အမည်',
  'Search events': 'တွေ့ဆုံပွဲ ရှာရန်',
  'Clear admin': 'ဝန်ထမ်းအားလုံး ဖယ်မည်',
  'Save admin': 'ဝန်ထမ်းသတ်မှတ်မှု သိမ်းမည်',
  'Find admin': 'ဝန်ထမ်းရှာရန်',
  'Assigned admin': 'တာဝန်ပေးထားသော ဝန်ထမ်းများ',
  'Manage admin': 'ဝန်ထမ်း သတ်မှတ်မည်',
  'Close event': 'တွေ့ဆုံပွဲ ပိတ်မည်',
  'Open event': 'တွေ့ဆုံပွဲ ဖွင့်မည်',
  Closed: 'ပိတ်ထား',
  Open: 'ဖွင့်ထား',
  'Event state': 'တွေ့ဆုံပွဲ အခြေအနေ',
  'Meetup date': 'တွေ့ဆုံမည့်ရက်',
  'Event name': 'တွေ့ဆုံပွဲအမည်',
  'Create event': 'တွေ့ဆုံပွဲ ဖန်တီးမည်',
  used: 'အသုံးပြုပြီး',
  Program: 'အစီအစဉ်',
  Visits: 'အကြိမ်ရေ',
  Period: 'ကာလ',
  'Find a program': 'အစီအစဉ်ရှာရန်',
  'Find an account': 'အကောင့်ရှာရန်',
  'Search memberships': 'အသင်းဝင်မှုရှာရန်',
  'Search programs': 'အစီအစဉ်ရှာရန်',
  'Change history': 'ပြောင်းလဲမှုမှတ်တမ်း',
  'All programs': 'အစီအစဉ်အားလုံး',
  'Save program': 'အစီအစဉ်သိမ်းမည်',
  Archived: 'သိမ်းဆည်းထား',
  Available: 'အသုံးပြုနိုင်',
  Cancelled: 'ပယ်ဖျက်ပြီး',
  Expired: 'သက်တမ်းကုန်ဆုံး',
  Completed: 'အကြိမ်ရေကုန်ဆုံး',
  Upcoming: 'မစတင်သေး',
  Active: 'အသုံးပြုနိုင်',
  'End date': 'ပြီးဆုံးရက်',
  'Start date': 'စတင်ရက်',
  'Total visits': 'တက်ရောက်ခွင့် စုစုပေါင်း',
  Benefits: 'ခံစားခွင့်များ',
  Description: 'ဖော်ပြချက်',
  'Program name': 'အစီအစဉ်အမည်',
  'Cancel membership': 'အသင်းဝင်မှု ပယ်ဖျက်မည်',
  'Renew membership': 'အသင်းဝင်မှု သက်တမ်းတိုးမည်',
  'Edit membership': 'အသင်းဝင်မှု ပြင်မည်',
  Purchase: 'အသင်းဝင်မှု သတ်မှတ်မည်',
  'Create program': 'အစီအစဉ်ဖန်တီးမည်',
  Overview: 'ခြုံငုံသုံးသပ်ချက်',
  'Users & admins': 'အသုံးပြုသူနှင့် ဝန်ထမ်းများ',
  Programs: 'အစီအစဉ်များ',
  Memberships: 'အသင်းဝင်မှုများ',
  'Meetup events': 'တွေ့ဆုံပွဲများ',
  'QR scanner': 'QR စကင်နာ',
  Attendance: 'တက်ရောက်မှု',
  'Reports & export': 'အစီရင်ခံစာများ',
  'Audit log': 'လုပ်ဆောင်မှုမှတ်တမ်း',
  Settings: 'ဆက်တင်များ',
  'Sign out': 'ထွက်မည်',
  'Sign in': 'အကောင့်ဝင်မည်',
  'Members, administrators and admin can sign in here.':
    'အသင်းဝင်များ၊ စီမံခန့်ခွဲသူများနှင့် ဝန်ထမ်းများ ဤနေရာမှ အကောင့်ဝင်နိုင်ပါသည်။',
  'New to MOE? Create a member account to get started.':
    'MOE တွင် အကောင့်မရှိသေးပါက အသင်းဝင်အကောင့် ဖွင့်နိုင်ပါသည်။',
  'Member sign in': 'အသင်းဝင် အကောင့်ဝင်ရန်',
  'For MOE administrators and admin.':
    'MOE စီမံခန့်ခွဲသူနှင့် ဝန်ထမ်းများအတွက်။',
  'Use the sign-in page for your account.':
    'သင့်အကောင့်အတွက် သက်ဆိုင်ရာ ဝင်ရောက်ရန်စာမျက်နှာကို သုံးပါ။',
  'Unable to sign in. Check your phone number and password, then try again.':
    'အကောင့်ဝင်၍ မရပါ။ ဖုန်းနံပါတ်နှင့် စကားဝှက်ကို စစ်ဆေးပြီး ထပ်စမ်းပါ။',
  'Link MOE account': 'MOE အကောင့်ချိတ်ရန်',
  'Open this link from the MOE Telegram bot.':
    'ဤလင့်ခ်ကို MOE Telegram bot မှ ဖွင့်ပါ။',
  'Sign in once to link this Telegram account.':
    'ဤ Telegram အကောင့်ကို ချိတ်ရန် တစ်ကြိမ် အကောင့်ဝင်ပါ။',
  'Sign in and link': 'အကောင့်ဝင်ပြီး ချိတ်မည်',
  'Back to bot': 'Bot သို့ ပြန်သွားရန်',
  'Reopen this link from the MOE bot and try again.':
    'MOE bot မှ လင့်ခ်ကို ပြန်ဖွင့်ပြီး ထပ်စမ်းပါ။',
  'Account linked. Check your bot chat.':
    'အကောင့်ချိတ်ပြီးပါပြီ။ Bot chat ကို ကြည့်ပါ။',
  'Account linked. Tap a button in the bot chat to continue.':
    'အကောင့်ချိတ်ပြီးပါပြီ။ ဆက်သုံးရန် bot chat ထဲက ခလုတ်ကို နှိပ်ပါ။',
  'Email address': 'အီးမေးလ်လိပ်စာ',
  'Sign in with your email address and password.':
    'အီးမေးလ်လိပ်စာနှင့် စကားဝှက်ဖြင့် ဝင်ပါ။',
  'Unable to sign in. Check your email address and password, then try again.':
    'အကောင့်ဝင်၍ မရပါ။ အီးမေးလ်လိပ်စာနှင့် စကားဝှက်ကို စစ်ဆေးပြီး ထပ်စမ်းပါ။',
  'Search by name, email or phone':
    'အမည်၊ အီးမေးလ် သို့မဟုတ် ဖုန်းနံပါတ်ဖြင့် ရှာရန်',
  'Try a different name, email or phone number.':
    'အခြား အမည်၊ အီးမေးလ် သို့မဟုတ် ဖုန်းနံပါတ်ဖြင့် ရှာကြည့်ပါ။',
  'Create a member or admin account.':
    'အသင်းဝင် သို့မဟုတ် ဝန်ထမ်း အကောင့်ဖွင့်ပါ။',
  'Console sign in': 'စီမံခန့်ခွဲရန် ဝင်မည်',
  'Phone number': 'ဖုန်းနံပါတ်',
  Password: 'စကားဝှက်',
  'Current end date': 'လက်ရှိ သက်တမ်းကုန်ရက်',
  'Choose a later date to extend this membership. Visits do not increase automatically.':
    'သက်တမ်းတိုးရန် နောက်ကျသည့်ရက်ကို ရွေးပါ။ တက်ရောက်ခွင့်အကြိမ်ရေ အလိုအလျောက် မတိုးပါ။',
  'Set the total visits for this member.':
    'ဤအသင်းဝင်အတွက် တက်ရောက်ခွင့်အကြိမ်ရေ သတ်မှတ်ပါ။',
  'Admin console': 'စီမံခန့်ခွဲမှု',
  'System Admin': 'စနစ်စီမံခန့်ခွဲသူ',
  'Management Admin': 'လုပ်ငန်းစီမံခန့်ခွဲသူ',
  'Event Admin': 'ပွဲတာဝန်ခံ',
  'System Admin console': 'စနစ်စီမံခန့်ခွဲမှု',
  'Management Admin console': 'လုပ်ငန်းစီမံခန့်ခွဲမှု',
  'Event Admin console': 'ပွဲတာဝန်ခံ စာမျက်နှာ',
  'Super Admin console': 'အဓိက စီမံခန့်ခွဲမှု',
  'Member account': 'အသင်းဝင်အကောင့်',
  'Welcome back': 'ပြန်လည်ကြိုဆိုပါသည်',
  'Create account': 'အကောင့်ဖန်တီးမည်',
  'Manage accounts': 'အကောင့်များ စီမံရန်',
  'Manage members': 'အသင်းဝင်များ စီမံရန်',
  'Manage admins': 'စီမံခန့်ခွဲသူများ စီမံရန်',
  'View members': 'အသင်းဝင်များ ကြည့်မည်',
  'View admins': 'စီမံခန့်ခွဲသူများ ကြည့်မည်',
  'Create members and manage access':
    'အသင်းဝင်အသစ် ဖန်တီးပြီး အသုံးပြုခွင့် စီမံမည်',
  'Create admins and manage roles':
    'စီမံခန့်ခွဲသူ ဖန်တီးပြီး အခန်းကဏ္ဍ စီမံမည်',
  'All roles': 'အခန်းကဏ္ဍအားလုံး',
  'All statuses': 'အခြေအနေအားလုံး',
  Enabled: 'အသုံးပြုခွင့်ရှိ',
  Disabled: 'အသုံးပြုခွင့်ပိတ်',
  Admin: 'စီမံခန့်ခွဲသူ',
  'Super Admin': 'အဓိက စီမံခန့်ခွဲသူ',
  Member: 'အသင်းဝင်',
  Name: 'အမည်',
  Role: 'အခန်းကဏ္ဍ',
  Access: 'အသုံးပြုခွင့်',
  'Password setup': 'စကားဝှက်အခြေအနေ',
  Actions: 'လုပ်ဆောင်ရန်',
  Ready: 'အဆင်သင့်',
  'Change required': 'ပြောင်းရန်လို',
  'Search by name or phone': 'အမည် သို့မဟုတ် ဖုန်းဖြင့် ရှာမည်',
  Search: 'ရှာမည်',
  Clear: 'ရှင်းမည်',
  Refresh: 'ပြန်ဖတ်မည်',
  Previous: 'နောက်သို့',
  Next: 'ရှေ့သို့',
  'No matching accounts': 'ကိုက်ညီသော အကောင့်မရှိပါ',
  'Try a different name or phone number.':
    'အခြားအမည် သို့မဟုတ် ဖုန်းနံပါတ်ဖြင့် ရှာကြည့်ပါ။',
  'Full name': 'အမည်အပြည့်အစုံ',
  'Temporary password': 'ယာယီစကားဝှက်',
  Reason: 'အကြောင်းရင်း',
  Cancel: 'မလုပ်တော့ပါ',
  'Save changes': 'ပြင်ဆင်မှု သိမ်းမည်',
  'Reset password': 'စကားဝှက် ပြန်သတ်မှတ်မည်',
  'Edit access': 'အသုံးပြုခွင့် ပြင်မည်',
  'Account settings': 'အကောင့်ဆက်တင်များ',
  'Change password': 'စကားဝှက်ပြောင်းမည်',
  'Current password': 'လက်ရှိစကားဝှက်',
  'New password': 'စကားဝှက်အသစ်',
  'Confirm new password': 'စကားဝှက်အသစ် အတည်ပြုပါ',
  'Update password': 'စကားဝှက်ပြောင်းမည်',
  'Change your temporary password': 'ယာယီစကားဝှက်ကို ပြောင်းပါ',
  'Total accounts': 'အကောင့်စုစုပေါင်း',
  'Enabled accounts': 'အသုံးပြုခွင့်ရှိသော အကောင့်များ',
  'Admin accounts': 'ဝန်ထမ်းအကောင့်များ',
  'Password changes required': 'စကားဝှက်ပြောင်းရန် လိုအပ်သူများ',
  'Account directory': 'အကောင့်စာရင်း',
  'View all accounts': 'အကောင့်အားလုံး ကြည့်မည်',
  'Quick actions': 'အမြန်လုပ်ဆောင်ရန်',
  'Secure your account': 'အကောင့်လုံခြုံရေး',
  'Member number': 'အသင်းဝင်အမှတ်',
  'Preferred language': 'ဘာသာစကား',
  'Coming next': 'မကြာမီ ဆက်ရေးမည်',
  'Back to overview': 'ခြုံငုံသုံးသပ်ချက်သို့ ပြန်မည်',
  Retry: 'ထပ်စမ်းမည်',
  'Please wait…': 'ခဏစောင့်ပါ…',
  'Checking your session…': 'အကောင့်ဝင်ထားမှု စစ်နေသည်…',
  Profile: 'ကိုယ်ရေးအချက်အလက်',
  Close: 'ပိတ်မည်',
  'Open navigation': 'စာမျက်နှာများ ဖွင့်မည်',
  'Close navigation': 'စာမျက်နှာများ ပိတ်မည်',
  'Show password': 'စကားဝှက်ပြမည်',
  'Hide password': 'စကားဝှက်ဖျောက်မည်',
  Page: 'စာမျက်နှာ',
  'Page identity verification completed':
    'Page မှ လူမှန်ဖြစ်ကြောင်း စစ်ပြီးပါပြီ',
  'Accounts on this page': 'ဤစာမျက်နှာရှိ အကောင့်များ',
  Language: 'ဘာသာစကား',
  'Account information': 'အကောင့်အချက်အလက်',
  'Live account data': 'လက်ရှိအကောင့်အချက်အလက်များ',
  'Account access': 'အကောင့်အသုံးပြုခွင့်',
};
Object.assign(my, {
  'Search categories': 'အမျိုးအစားများ ရှာမည်',
  'Search training events': 'သင်တန်းနှင့် ပွဲများ ရှာမည်',
  Soon: 'မကြာမီ',
  You: 'သင်',
  'Shared workspace': 'စုပေါင်းလုပ်ငန်းခွင်',
  'Account security': 'အကောင့်လုံခြုံရေး',
  'Sign in with your phone number and password.':
    'ဖုန်းနံပါတ်နှင့် စကားဝှက်ဖြင့် အကောင့်ဝင်ပါ။',
  'Manage accounts, roles and access in one place.':
    'အကောင့်များနှင့် အသုံးပြုခွင့်များကို စီမံပါ။',
  'Manage your password and workspace language.':
    'စကားဝှက်နှင့် ဘာသာစကားကို ရွေးချယ်ပါ။',
  'Passwords do not match.': 'စကားဝှက်များ မတူပါ။',
  'Choose a different new password.': 'မတူသော စကားဝှက်အသစ်ကို ရွေးပါ။',
  'Phone number or password is incorrect.':
    'ဖုန်းနံပါတ် သို့မဟုတ် စကားဝှက် မှားနေပါသည်။',
  'Current password is incorrect, or your session expired.':
    'လက်ရှိစကားဝှက် မှားနေခြင်း သို့မဟုတ် ဝင်ထားမှုသက်တမ်း ကုန်နေခြင်း ဖြစ်နိုင်ပါသည်။',
  'Programs & memberships': 'အစီအစဉ်နှင့် အသင်းဝင်မှုများ',
  'Attendance reports': 'တက်ရောက်မှု အစီရင်ခံစာ',
  'Members and administrators': 'အသင်းဝင်၊ ဝန်ထမ်းနှင့် စီမံခန့်ခွဲသူများ',
  'Keep your workspace up to date': 'လိုအပ်သော ပြင်ဆင်မှုများ လုပ်ဆောင်ပါ',
  'Create accounts and manage access': 'အကောင့်ဖန်တီးပြီး အသုံးပြုခွင့် စီမံပါ',
  'Update your password': 'စကားဝှက်ပြောင်းပါ',
  'Why are you making this change?': 'ပြောင်းလဲမှုအကြောင်းရင်း ထည့်ပါ။',
  'This workspace is being prepared.': 'ဤလုပ်ဆောင်ချက်ကို ပြင်ဆင်နေပါသည်။',
  'Your session has expired. Please sign in again.':
    'ဝင်ထားမှုသက်တမ်း ကုန်ပါပြီ။ ပြန်ဝင်ပါ။',
  'You have signed out.': 'အကောင့်မှ ထွက်ပြီးပါပြီ။',
  'Password updated. Sign in again with your new password.':
    'စကားဝှက်ပြောင်းပြီးပါပြီ။ စကားဝှက်အသစ်ဖြင့် ပြန်ဝင်ပါ။',
  'Set a new password before continuing to your workspace.':
    'ဆက်သုံးရန် စကားဝှက်အသစ်ကို အရင်ပြောင်းပါ။',
  'Updating your password signs you out on every device. Sign in again with the new password.':
    'စကားဝှက်ပြောင်းလျှင် စက်အားလုံးမှ ထွက်သွားပါမည်။ စကားဝှက်အသစ်ဖြင့် ပြန်ဝင်ပါ။',
  'The account owner must change this password at first sign-in.':
    'ပထမဆုံး ဝင်ချိန်တွင် ယာယီစကားဝှက်ကို ပြောင်းရပါမည်။',
});
Object.assign(my, {
  Categories: 'အမျိုးအစားများ',
  Category: 'အမျိုးအစား',
  'Create category': 'အမျိုးအစား ဖန်တီးမည်',
  'Edit category': 'အမျိုးအစား ပြင်မည်',
  'Save category': 'အမျိုးအစား သိမ်းမည်',
  Enrollments: 'စာရင်းသွင်းမှုများ',
  Enrollment: 'စာရင်းသွင်းမှု',
  'Create enrollment': 'စာရင်းသွင်းမည်',
  'Edit enrollment': 'စာရင်းသွင်းမှု ပြင်မည်',
  'Renew enrollment': 'စာရင်းသွင်းမှု သက်တမ်းတိုးမည်',
  'Cancel enrollment': 'စာရင်းသွင်းမှု ပယ်ဖျက်မည်',
  'Enrollment status': 'စာရင်းသွင်းမှု အခြေအနေ',
  'No enrollments found': 'စာရင်းသွင်းမှု မတွေ့ပါ။',
  'Search enrollments': 'စာရင်းသွင်းမှု ရှာမည်',
  'Training events': 'သင်တန်းနှင့် ပွဲများ',
  'Create training event': 'သင်တန်း သို့မဟုတ် ပွဲ ဖန်တီးမည်',
  'Earlier training events': 'ယခင် သင်တန်းနှင့် ပွဲများ',
  'Previously recorded dates and history are retained here.':
    'ယခင်ရက်စွဲများနှင့် မှတ်တမ်းများကို ဤနေရာတွင် ထိန်းသိမ်းထားပါသည်။',
  'Change training event status': 'သင်တန်း သို့မဟုတ် ပွဲ အခြေအနေ ပြောင်းမည်',
  'Change status': 'အခြေအနေ ပြောင်းမည်',
  'Program Type': 'အစီအစဉ် အမျိုးအစား',
  'Program Types': 'အစီအစဉ် အမျိုးအစားများ',
  'Program type': 'အစီအစဉ် အမျိုးအစား',
  'Eligible count': 'တက်ခွင့်ရက် အရေအတွက်',
  Price: 'ဈေးနှုန်း',
  'Event name': 'သင်တန်း သို့မဟုတ် ပွဲ အမည်',
  'Event type': 'ပွဲ အမျိုးအစား',
  'Venue / Location': 'ကျင်းပမည့်နေရာ',
  'Meeting link': 'အွန်လိုင်း တက်ရောက်ရန် လင့်ခ်',
  Capacity: 'တက်ရောက်နိုင်သူ အရေအတွက်',
  'Validity start': 'သက်တမ်း စတင်ရက်',
  'Validity end': 'သက်တမ်း ကုန်ဆုံးရက်',
  'Price paid': 'ပေးချေထားသည့် ငွေပမာဏ',
  'Payment method': 'ငွေပေးချေသည့်နည်းလမ်း',
  'Payment reference': 'ငွေပေးချေမှု မှတ်ချက်',
  Notes: 'မှတ်စု',
  'Internal only.': 'ရုံးတွင်း အသုံးပြုရန်သာ။',
  'Attendance types and prices': 'တက်ရောက်မှု အမျိုးအစားနှင့် ဈေးနှုန်းများ',
  'Master price': 'အဓိက ဈေးနှုန်း',
  'Apply master price': 'အဓိက ဈေးနှုန်း အသုံးပြုမည်',
  enabled: 'ဖွင့်ထားသည်',
  'Enable at least one attendance mode and set its price for this program.':
    'တက်ရောက်မှု အမျိုးအစား အနည်းဆုံး တစ်ခုကို ဖွင့်ပြီး ဈေးနှုန်း သတ်မှတ်ပါ။',
  'In-person venue': 'လူကိုယ်တိုင် တက်ရောက်ရန်',
  'Online meeting link': 'အွန်လိုင်း လင့်ခ်ဖြင့် တက်ရောက်ရန်',
  'Not offered': 'မရနိုင်ပါ',
  'No active attendance types available.':
    'အသုံးပြုနိုင်သော တက်ရောက်မှု အမျိုးအစား မရှိသေးပါ။',
  'Select at least one attendance type to save this program.':
    'ဤအစီအစဉ်ကို သိမ်းဆည်းရန် တက်ရောက်မှု အမျိုးအစား အနည်းဆုံး တစ်ခု ရွေးချယ်ပါ။',
  'Inactive programs cannot be enrolled.':
    'ပိတ်ထားသော အစီအစဉ်များတွင် စာရင်းသွင်း၍ မရပါ။',
  'Select date': 'ရက်စွဲ ရွေးပါ',
  'Choose date': 'ရက်စွဲ ရွေးချယ်ပါ',
  'Clear date': 'ရက်စွဲ ဖျက်မည်',
  'Previous month': 'ယခင်လ',
  'Next month': 'နောက်လ',
  Month: 'လ',
  Year: 'နှစ်',
  Today: 'ယနေ့',
  Clear: 'ဖျက်မည်',
  'Event dates': 'ပွဲရက်စွဲများ',
  scheduled: 'သတ်မှတ်ပြီး',
  'Duplicate date': 'ရက်စွဲ တူနေပါသည်',
  'Not set': 'မသတ်မှတ်ရသေးပါ',
  'Slots from the program’s eligible count. Each date defaults to the event address and time; change a row to override it.':
    'အစီအစဉ်၏ တက်ခွင့်ရက် အရေအတွက်အတိုင်း ရက်စွဲများ ထည့်သွင်းပါ။ ရက်တစ်ခုချင်းစီအတွက် နေရာနှင့် အချိန်ကို သီးသန့်ပြောင်းလဲနိုင်ပါသည်။',
  'Select time': 'အချိန် ရွေးပါ',
  'Choose time': 'အချိန် ရွေးချယ်ပါ',
  'Clear time': 'အချိန် ဖျက်မည်',
  Hr: 'နာရီ',
  Min: 'မိနစ်',
  Now: 'ယခုအချိန်',
  Done: 'ပြီးပြီ',
  'Already enrolled': 'စာရင်းသွင်းပြီးသား',
  'This member has already enrolled in this program.':
    'ဤအဖွဲ့ဝင်သည် ဤအစီအစဉ်တွင် စာရင်းသွင်းပြီးသားဖြစ်ပါသည်။',
  'You can adjust the enrollment price below if offering a returning-member discount.':
    'အဖွဲ့ဝင်ဟောင်း လျှော့ဈေးပေးလိုပါက အောက်ပါ ဈေးနှုန်းကွက်တွင် ပြင်ဆင်နိုင်ပါသည်။',
  Bonus: 'အခမဲ့ (Bonus)',
  'Select Yes to make this enrollment free.':
    'ဤစာရင်းသွင်းမှုကို အခမဲ့ပြုလုပ်လိုပါက Yes ကို ရွေးပါ။',
  'Free bonus enrollment.': 'အခမဲ့ Bonus စာရင်းသွင်းမှု။',
  'Prefilled from the selected event.':
    'ရွေးချယ်ထားသော ပွဲ၏ ဈေးနှုန်းကို အလိုအလျောက် ဖြည့်ထားပါသည်။',
  'Price reason': 'ဈေးနှုန်း အကြောင်းရင်း',
  'Required because the enrollment price differs from the event price.':
    'ပွဲဈေးနှုန်းနှင့် မတူညီသောကြောင့် အကြောင်းရင်း ထည့်သွင်းရန် လိုအပ်ပါသည်။',
  'Optional unless you change the price from the event price.':
    'ပွဲဈေးနှုန်းကို ပြောင်းလဲမှသာ ထည့်သွင်းရန် လိုအပ်ပါသည်။',
  'Optional — explain why this bonus enrollment was granted.':
    'ရွေးချယ်ထည့်နိုင်သည် — ဤအခမဲ့ Bonus စာရင်းသွင်းမှု ပေးရသည့် အကြောင်းရင်း။',
  'e.g. Returning member discount, early-bird offer, or scholarship…':
    'ဥပမာ — အဖွဲ့ဝင်ဟောင်း လျှော့ဈေး၊ Early-bird discount စသည်…',
  'Select a program type first': 'Program Type ကို အရင်ရွေးပါ',
  'Select a program type first.': 'Program Type ကို အရင်ရွေးချယ်ပါ။',
  'Filtered by the chosen program type.':
    'ရွေးထားသည့် Program Type ၏ အစီအစဉ်များသာ ပြသသည်။',
  'Auto-filled from the event start date — editable.':
    'သင်တန်းပွဲ စတင်ရက်မှ အလိုအလျောက် ဖြည့်ထားသည် — ပြင်ဆင်နိုင်သည်။',
  'Auto-filled from the event end date — editable.':
    'သင်တန်းပွဲ ပြီးဆုံးရက်မှ အလိုအလျောက် ဖြည့်ထားသည် — ပြင်ဆင်နိုင်သည်။',
  'Assign Event Admin': 'Assign Event Admin',
  'Assigned event admins': 'တာဝန်ပေးထားသော Event Admin များ',
  'Save event admins': 'Event Admin သတ်မှတ်မှု သိမ်းမည်',
  'At least one event admin must be assigned; only assigned event admins can scan and check in this event.':
    'အနည်းဆုံး Event Admin တစ်ဦး သတ်မှတ်ပါ။ သတ်မှတ်ထားသည့် Event Admin များသာ QR စစ်၍ တက်ရောက်မှု မှတ်တမ်းတင်နိုင်သည်။',
  'Fill consecutive days': 'ဆက်တိုက်ရက်များ အလိုအလျောက်ဖြည့်မည်',
  Day: 'ရက်',
  Session: 'အပိုင်း',
  'Use default': 'မူလတန်ဖိုးပြန်သုံးမည်',
  'Reset time and location to event default':
    'အချိန်နှင့် နေရာကို ပွဲ၏ မူလတန်ဖိုးသို့ ပြန်ပြောင်းမည်',
  Default: 'မူလ',
  'Select all': 'အားလုံးရွေးမည်',
  'Clear selection': 'ရွေးထားသည်များ ဖျက်မည်',
  'Change program type?': 'Program Type ပြောင်းမလား?',
  'Change program?': 'Program ပြောင်းမလား?',
  'Replace current settings?': 'လက်ရှိဖြည့်ထားသည်များကို အစားထိုးမလား?',
  'Changing the program type will clear the selected program, dates, time/address overrides, and assigned event admins.':
    'Program Type ပြောင်းလိုက်ပါက ရွေးထားသော Program၊ ရက်စွဲများ၊ အချိန်/နေရာ ပြင်ဆင်ချက်များနှင့် သတ်မှတ်ထားသော Event Admin များ ပျက်သွားပါမည်။',
  'Changing the program will clear entered dates, time/address overrides, and assigned event admins.':
    'Program ပြောင်းလိုက်ပါက ဖြည့်ထားသော ရက်စွဲများ၊ အချိန်/နေရာ ပြင်ဆင်ချက်များနှင့် သတ်မှတ်ထားသော Event Admin များ ပျက်သွားပါမည်။',
  'Loading the last event settings will replace your current program, dates, overrides, and assigned event admins.':
    'ယခင်ပွဲဆက်တင်များ ပြန်တင်ပါက လက်ရှိ Program၊ ရက်စွဲများ၊ ပြင်ဆင်ချက်များနှင့် Event Admin များ အစားထိုးသွားပါမည်။',
  'Clear & continue': 'ရှင်းပြီး ဆက်လုပ်မည်',
  'Replace settings': 'အစားထိုးမည်',
  'Use same link': 'Link တူတူသုံးမည်',
  'Customize location': 'နေရာ သီးသန့်ပြင်မည်',
  'Hide location': 'နေရာပြင်ဆင်မှု ပိတ်မည်',
  'Using event default locations': 'ပွဲ၏ မူလနေရာ/လင့်ခ်များကို သုံးထားသည်',
  'Custom location set': 'နေရာ သီးသန့်ပြင်ထားသည်',
  'Prefilled from program — set price and location per mode.':
    'အစီအစဉ်မှ ဖြည့်ထားသည် — အမျိုးအစားတစ်ခုချင်းစီ ဈေးနှင့် နေရာ/လင့်ခ် ထည့်ပါ။',
  Members: 'အသင်းဝင်များ',
  Admins: 'စီမံသူများ',
  'Create member': 'အသင်းဝင်အသစ် ထည့်မည်',
  'Create admin': 'Admin အသစ် ထည့်မည်',
  'Member ID': 'အသင်းဝင်နံပါတ်',
  'All admins': 'Admin အားလုံး',
  'Search by name, phone or member code':
    'အမည်၊ ဖုန်း သို့မဟုတ် အသင်းဝင်ကုဒ်ဖြင့် ရှာရန်',
  'Search by name or email': 'အမည် သို့မဟုတ် အီးမေးလ်ဖြင့် ရှာရန်',
  'Members on this page': 'ဤစာမျက်နှာရှိ အသင်းဝင်များ',
  'Admins on this page': 'ဤစာမျက်နှာရှိ Admin များ',
  'No matching members': 'ကိုက်ညီသော အသင်းဝင် မရှိပါ',
  'No matching admins': 'ကိုက်ညီသော Admin မရှိပါ',
  'Try a different name, phone number or member code.':
    'အခြားအမည်၊ ဖုန်းနံပါတ် သို့မဟုတ် အသင်းဝင်ကုဒ်ဖြင့် ပြန်ရှာပါ။',
  'Try a different name or email address.':
    'အခြားအမည် သို့မဟုတ် အီးမေးလ်ဖြင့် ပြန်ရှာပါ။',
  'Manage member accounts, phone logins and personal QR codes.':
    'အသင်းဝင်အကောင့်များ၊ ဖုန်းဝင်ရောက်မှုနှင့် ကိုယ်ပိုင် QR ကုဒ်များကို စီမံပါ။',
  'Manage system, management and event administrator accounts.':
    'System၊ Management နှင့် Event Admin အကောင့်များကို စီမံပါ။',
  'Create a member account using a Myanmar phone number.':
    'မြန်မာဖုန်းနံပါတ်ဖြင့် အသင်းဝင်အကောင့်အသစ် ဖန်တီးပါ။',
  'Create a management or event admin account.':
    'Management သို့မဟုတ် Event Admin အကောင့်အသစ် ဖန်တီးပါ။',
});
const displayTerms: Record<string, string> = {
  Memberships: 'Enrollments',
  'Meetup events': 'Training events',
  'Edit membership': 'Edit enrollment',
  'Renew membership': 'Renew enrollment',
  'Cancel membership': 'Cancel enrollment',
};
export function useText() {
  const language = useContext(LanguageContext);
  return (text: string) => {
    const label = displayTerms[text] || text;
    return language === 'my' ? my[label] || label : label;
  };
}
