import type { BotSchedule } from './api'
import { CHARACTERS, FACE_COLOURS, type BotFace } from './bot-faces'
import { iconNames, type BotLabel } from './bot-labels'

/** BT37: an account the bot needs, that the person connects in OpenBot. */
export const NEEDS = ['mail', 'calendar', 'jira', 'github'] as const
export type BotNeed = (typeof NEEDS)[number]

export interface BotTemplate extends BotLabel {
  id: string
  name: string
  /** What it does, in a line. */
  about: string
  /** What it has to do: its instructions. */
  text: string
  face: BotFace
  /** Without one it works only when it is talked to. */
  schedule?: BotSchedule
  needs?: BotNeed
}
export interface BotTemplates {
  title: string
  items: BotTemplate[]
}
type T = (text: string) => string

const HOURLY: BotSchedule = { kind: 'hourly', minute: 0 }
const daily = (time: string): BotSchedule => ({ kind: 'daily', time })
const weekdays = (time: string): BotSchedule => ({ kind: 'weekdays', time })
const weekly = (weekday: number, time: string): BotSchedule => ({ kind: 'weekly', weekday, time })

/** BT33: by what they are for. */
export function botTemplates(t: T): BotTemplates[] {
  const labels = iconNames(t)
  let n = 0
  const one = (id: string, icon: string, name: string, about: string, text: string, schedule?: BotSchedule, needs?: BotNeed): BotTemplate => {
    const face: BotFace = { character: CHARACTERS[(n * 5 + 2) % CHARACTERS.length]!, colour: FACE_COLOURS[(n++ * 3) % FACE_COLOURS.length]! }
    return { id, icon, label: labels[icon]!, name, about, text: `${text} ${t('Only look and tell me: do not write to anybody, publish, merge, delete or change files by yourself.')}`, face, ...(schedule && { schedule }), ...(needs && { needs }) }
  }
  return [
    {
      title: t('Code'),
      items: [
        one('mr-reviewer', 'git-pull-request', t('MR reviewer'), t('Reads the MRs that wait for your review and points at what is risky'), t('Look at the MRs that wait for my review, with gh or glab, whichever each repo uses. For each one tell me in three lines what it changes, what could go wrong and where I should look first. The riskiest first.'), weekdays('09:00')),
        one('bug-detective', 'bug', t('Bug detective'), t('Repeats a bug you tell it about and says where it comes from'), t('When I tell you about a bug, look for a way to make it happen again, follow it to the line that causes it and explain why. Give me the steps, the file and the smallest fix. If you cannot repeat it, say what you are missing.')),
        one('dependencies', 'package', t('Dependencies'), t('Old packages or with holes, and which to update first'), t('Check the dependencies of my projects: which have known holes and which are far behind. Tell me which three to update first, why, and what could break with each.'), weekly(1, '10:00')),
        one('not-reviewed', 'eye', t('Not reviewed'), t('What the agents finished and nobody has looked at'), t('Look for branches with finished commits that have no MR, and MRs that nobody has reviewed. Give me a short list, the oldest first, with a line about what each one is.'), daily('18:00')),
        one('tidy-works', 'trash-2', t('Tidy works'), t('Finished or forgotten worktrees; it deletes only if you say so'), t('List the worktrees and branches of my projects that are already merged or that nobody has touched in two weeks. Say how much disk each one takes and whether it has something not pushed. Wait for my yes before removing any.'), weekly(5, '16:00')),
        one('security', 'shield', t('Security'), t('Keys in sight and dangerous code in what changed last'), t('Read what changed in my projects since yesterday and look for keys or passwords in sight, input that nobody checks and permissions that are too wide. Tell me only what is real, with its file and its line. Never copy a key in your answer.'), weekdays('08:00')),
        one('missing-tests', 'flask-conical', t('Missing tests'), t('Where a test would save you the next scare'), t('Look at what changed this week and at the bugs that were fixed. Tell me the three places where a test is most needed, what it should check and why there.'), weekly(3, '10:00'))
      ]
    },
    {
      title: t('Releases and CI'),
      items: [
        one('next-release', 'rocket', t('Next release'), t('What holds back the next version'), t('Tell me what is missing for the next version: MRs that have not been merged, red checks and open bugs marked as important. Say what blocks it and what can wait.'), weekdays('10:00')),
        one('release-notes', 'newspaper', t('Release notes'), t('Drafts them with what has been merged'), t('With what has been merged since the last version, draft the release notes for the people who use it: what is new, what was fixed and what they have to do. No commit names. Leave the draft here for me.'), weekly(5, '12:00')),
        one('red-ci', 'check-check', t('Red CI'), t('Why it fails, and which tests only fail sometimes'), t('Look at the last CI runs of my projects. If one is red, read its log and tell me why in two lines. If a test fails sometimes and passes others, say which one and how often. If everything is green, one line is enough.'), HOURLY),
        one('deploys', 'cloud', t('Deploys'), t('Tells what went into each one and warns if something goes wrong'), t('Look for deploys since the last time you looked. For each one tell me what went in, and whether errors went up or something is slower since then. If there are none, one line is enough.'), HOURLY)
      ]
    },
    {
      title: t('Pods'),
      items: [
        one('pod-guard', 'container', t('Pod guard'), t('Looks at why one went down. It only reads'), t('Look at my pods with kubectl, only with commands that read. If one restarts, does not start or has run out of memory, read its events and its last lines and tell me why. Never read Kubernetes Secrets.'), HOURLY),
        one('usage', 'gauge', t('Pod usage'), t('The ones that ask for too much memory or are short of it'), t('Compare what each of my pods asks for with what it uses, with kubectl and only reading. Tell me which ask for far too much and which are about to run short, with the numbers.'), weekly(1, '09:00')),
        one('log-errors', 'terminal', t('Errors in the logs'), t('Groups the ones that repeat and says which one is new'), t('Read the logs of my pods since yesterday, only reading. Group the errors that are the same, say how many times each one comes out and mark the ones that were not there before. Hide names, emails and keys.'), daily('08:00'))
      ]
    },
    {
      title: t('Plan@@group'),
      items: [
        one('week', 'target', t('The week'), t('A summary of the projects you choose'), t('Tell me how the week went in my projects: what was finished, what is halfway and what got stuck. Ten lines at most, by project. End with what you would do on Monday.'), weekly(5, '14:00')),
        one('docs', 'file-text', t('Docs up to date'), t('What it says and the code no longer does'), t('Compare the README and the docs of my projects with the code. Tell me what they promise that is no longer true and what is new and not written, with the line and the text you would put.'), weekly(2, '10:00')),
        one('specs', 'pen-line', t('Writes specs'), t('From a conversation to a short contract'), t('When I tell you about something I want to build, ask me what is not clear, one question at a time. Then write a page: what will be true when it is done, what stays out and how it will be checked. Give it to me here.')),
        one('jira', 'list-checks', t('Clean Jira'), t('Old tasks, repeated or without an owner'), t('Look at the open tasks of my Jira projects. Tell me which look repeated, which nobody has touched in a month and which have no owner, and what you would do with each. Change none of them.'), weekly(1, '11:00'), 'jira'),
        one('splits', 'layers', t('Splits tasks'), t('From a big task to pieces that fit in a day'), t('When I give you a task, split it into pieces that can be finished in a day and be used by themselves. For each one say what will work when it is done and which one goes before. Give them to me here; do not create them in Jira.'), undefined, 'jira'),
        one('issues', 'kanban', t('Issues in order'), t('Suggests labels for the new ones and finds the repeated ones'), t('Read the new issues of my GitHub projects. For each one propose a label and how urgent it is, and say whether it repeats another, with its number. Do not answer nor label them yourself.'), weekdays('09:30'), 'github')
      ]
    },
    {
      title: t('For you'),
      items: [
        one('daily', 'clock', t('The daily'), t('What you and your agents did yesterday, and what is next today'), t('Prepare my daily: what was done yesterday in my projects, what is next today and what blocks me. Three short parts, in words that somebody outside the project understands.'), weekdays('09:15')),
        one('mail', 'mail', t('Important mail'), t('Only the ones that need an answer from you'), t('Look at the mail that came in since yesterday and tell me only the ones that need an answer from me: who, what they want and by when. For each one suggest an answer in two lines. Do not send nor file anything.'), daily('09:00'), 'mail'),
        one('meeting', 'calendar', t('Before the meeting'), t('The tasks, MRs and papers it will be about'), t('Look at my meetings of today. For each one tell me what it is about, which tasks or MRs will come up and what I should have decided before going in. Five lines for each at most.'), weekdays('08:30'), 'calendar'),
        one('spend', 'coins', t('Your AI spend'), t('Where the plan has gone this week'), t('Look at what my agents have used this week. Tell me in what it went, which work cost more than it was worth and one thing I could change to spend less. Do not copy my conversations.'), weekly(5, '17:00'))
      ]
    },
    {
      title: t('Shop and web'),
      items: [
        one('shop', 'shopping-cart', t('Shop open'), t('Tries to buy and warns if something breaks'), t('Open my shop, look for a product, put it in the cart and get to the payment. Stop before paying. If a step fails or takes more than five seconds, tell me which one and what you saw. If it all works, one line is enough.'), HOURLY),
        one('translations', 'languages', t('Translations'), t('Texts not translated, or that no longer say the same'), t('Compare the texts of my projects in each language. Tell me which are not translated, which no longer say the same and which sound strange, with the text you would put.'), weekly(4, '10:00')),
        one('fast-web', 'activity', t('Fast web'), t('Pages that have become slow, and since when'), t('Measure how long the main pages of my web take to load and compare it with the last time. Tell me which have got slower, since when and what weighs the most in each.'), weekly(1, '08:00')),
        one('accessible', 'accessibility', t('Accessible'), t('What cannot be read or used with the keyboard'), t('Go through the main pages of my web with the keyboard alone. Tell me what cannot be reached, what cannot be read for its size or its colour and which images say nothing. The worst first, with its page.'), weekly(3, '09:00'))
      ]
    }
  ]
}
