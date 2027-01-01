import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { ATLAS_STATUS, CALENDLY_URL, CONTACT_EMAIL, mailto } from './site/siteData'
import { SiteFooter, SiteNav } from './site/SiteChrome'
import { SectionHead } from './site/Sections'
import { MODULES } from './site/moduleTiles'
import { Tile } from './site/Story'
import { ProductStage, type StageScene } from './site/stages/ProductStage'
import { AtlasStage } from './site/stages/AtlasStage'
import { useLean } from './site/lean'
import { ProductVideos } from './site/Videos'
import './landing-shared.css'
import './LandingPage.css'
import './LandingApple.css'
import './ProductPage.css'
import './AtlasPage.css'

/* ── Atlas ───────────────────────────────────────────────────
 *
 * The application on top of the modules. It runs the whole company, and it
 * is about tasks, not flowcharts: where each one started, what changed it,
 * who decided and how it ended. Atlas is not out yet, so the page says so at
 * the top, under the drawing and in "Where it stands", which also parts what
 * runs today from what does not. When a part ships, move its line. No price,
 * date, customer or measured claim: there are none.
 */

const NOTE = 'Illustration. Atlas is coming soon.'

const SCENES: StageScene[] = [
  { name: 'Start', title: 'Everything starts somewhere.', line: 'An email, a new rule, a late delivery. Atlas notices and starts the task.', stay: 6, note: NOTE },
  { name: 'Grow', title: 'Then it grows.', line: 'Tasks split, meet each other and change direction. Atlas follows them, so nobody has to redraw a flowchart.', stay: 9, note: NOTE },
  { name: 'Do', title: 'And it gets done.', line: 'Agents do the work. Your people step in where the task needs them.', stay: 10, note: NOTE },
  { name: 'Story', title: 'Open a task. Read its story.', line: 'Where it began, what changed it, who decided, and why it ended the way it did.', stay: 10, note: NOTE },
  { name: 'Learn', title: 'The next one is easier.', line: 'When the same kind of task keeps coming, Atlas proposes a standard way to do it. You approve it.', stay: 7, note: NOTE },
]

/** How deep people stay in, task by task. The word is lower case: Autopilot is the Factory's add-on. */
const LOOP = [
  { title: 'It just does it', desc: 'Routine work you have cleared runs from start to finish. Anything outside it stops and asks.' },
  { title: 'It asks first', desc: 'The work is ready and waits for a yes from the person you name. Payments and contracts always do.' },
  { title: 'It works with you', desc: 'When a task needs judgement, the agent prepares and suggests, and your expert leads.' },
]

const EASY = [
  { title: 'It does the mapping', desc: 'Atlas drafts the map from what you let it read. Every step shows its source, and what it could not find becomes a question for your people.' },
  { title: 'It rehearses first', desc: 'A new way of working runs on past tasks before it goes live. Your expert checks the results, then you approve that exact version.' },
  { title: 'It improves how you work', desc: 'It learns from finished tasks and proposes which steps agents could take over, which stay with people and which nobody needs any more. You decide.' },
  { title: 'It builds what is missing', desc: 'When a task needs one of your systems, an agent writes the connector. An administrator sees what it can read or change, and approves it.' },
  { title: 'Every task has an owner', desc: 'You see who has it, when it is due and what it waits for. When an answer is late, the owner is told.' },
  { title: 'It deals with problems', desc: 'When something fails, it tries again and looks for the cause. Then it proposes a fix, or explains the problem to the person responsible.' },
  { title: 'It does what you allow', desc: 'Agents reach only the documents and systems you open to them. An email can start a task, but it cannot change what an agent may do.' },
  { title: 'You can stop it', desc: 'Stop one task, one kind of work or everything, at once. The record stays.' },
  { title: 'It stays on your servers', desc: 'Your documents, agents and tasks stay in your network. With open models on your own GPUs, no outside AI provider is needed.' },
]

const STANDS = [
  {
    title: 'Ready today',
    items: [
      { title: 'Fleet', desc: 'An agent in its own isolated machine for every person and app.' },
      { title: 'DocChain', desc: 'Your documents and results, with every version and approval on record.' },
      { title: 'The igni app', desc: 'Where people talk to agents and approve what they do.' },
    ],
  },
  {
    title: 'Coming with Atlas',
    items: [
      { title: 'The map, on autopilot', desc: 'Atlas studies what you have and drafts your company and how its work could be done. Your people correct and approve it.' },
      { title: 'Tasks, and their story', desc: 'Follow every task: its start, each change, each decision and the result.' },
      { title: 'Rehearsals', desc: 'Try a new way of working on past tasks before it touches a real one.' },
      { title: 'Goals', desc: 'Atlas proposes goals your company can reach with what it has, and says when one is not realistic.' },
      { title: 'Connectors', desc: 'Written when they are needed, to read from your systems and to make changes in them.' },
      { title: 'Retries and repair', desc: 'Work that fails is tried again, investigated and given to the right person.' },
      { title: 'Learning', desc: 'Better ways of working from finished tasks and from every correction.' },
      { title: 'A stop for everything', desc: 'One task, one kind of work or the whole company, at any time.' },
    ],
  },
]

export function AtlasPage() {
  useDocumentTitle(
    'Atlas: make your whole company AI-native',
    'Atlas, coming soon, runs your company\u2019s work on autopilot and shows the story of every task: where it started, what changed it, who decided and how it ended.',
  )
  useLean('.ap')
  const base = MODULES.filter((m) => m.name === 'Fleet' || m.name === 'DocChain')

  return (
    <main className="landing landing--main lp ap pp">
      <SiteNav />

      <section className="landing-hero">
        <p className="pp-name">
          Atlas <em className="lp-pill lp-pill--build">{ATLAS_STATUS}</em>
        </p>
        <h2>
          Your whole company, <span className="landing-hero-gradient">AI-native.</span>
        </h2>
        <p className="landing-hero-sub">
          Atlas will map out your company and run its work on autopilot, with your people in the
          loop as deeply as each task needs. Every task and every decision on record.
        </p>
        <div className="lp-hero-cta">
          <a href={CALENDLY_URL} className="landing-btn-primary" target="_blank" rel="noopener noreferrer">
            Schedule a call
          </a>
          <a href="#how" className="landing-btn-secondary">
            See how it works
          </a>
        </div>
      </section>

      <ProductStage label="How work lives in Atlas" scenes={SCENES} Drawing={AtlasStage} />

      <ProductVideos product="atlas" title="In three minutes." />

      <section className="landing-section lp-center" id="autopilot">
        <SectionHead label="On autopilot" title={<>It does the work.<br /> Your people stay in the loop.</>}>
          As deeply as the task requires. You set how far for each kind of work, and change it whenever
          you like.
        </SectionHead>
        <div className="pp-points">
          {LOOP.map((x) => (
            <div key={x.title} className="lp-sec-card">
              <h4>{x.title}</h4>
              <p>{x.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="ap-band">
        <section className="landing-section lp-center" id="control">
          <SectionHead label="Without breaking a sweat" title={<>A new way of working.<br /> From a draft, not a blank page.</>} />
          <div className="pp-points">
            {EASY.map((x) => (
              <div key={x.title} className="lp-sec-card">
                <h4>{x.title}</h4>
                <p>{x.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="landing-section lp-center" id="foundation">
        <SectionHead label="What it stands on" title={<>One gives it a memory.<br /> One gives it hands.</>} />
        <div className="ap-row at-base">
          {base.map((m) => (
            <Tile key={m.name} kind="module" name={m.name} href={m.href} line={m.line}>
              {m.drawing}
            </Tile>
          ))}
        </div>
        <p className="pp-aside">
          <strong>Both are available today.</strong> Start with them now, and Atlas builds on what
          you already have. <a href="/#start">Pilot either one before you pay its licence</a>.
        </p>
      </section>

      <div className="ap-band">
        <section className="landing-section lp-center" id="status">
          <SectionHead label="Where it stands" title="What runs now, and what comes next." />
          <div className="pp-cols at-stands">
            {STANDS.map((part) => (
              <div key={part.title}>
                <h4>{part.title}</h4>
                <ul className="pp-list">
                  {part.items.map((x) => (
                    <li key={x.title}>
                      <strong>{x.title}</strong>
                      <p>{x.desc}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="landing-section lp-center pp-price" id="start">
        <SectionHead label="How to begin" title={<>Start with one kind of work.<br /> Then the next.</>}>
          Bring one that repeats, relies on documents and has a clear owner. We will show you how
          it could run, and what you can start with today.
        </SectionHead>
        <div className="lp-hero-cta">
          <a href={CALENDLY_URL} className="landing-btn-primary" target="_blank" rel="noopener noreferrer">
            Schedule a call
          </a>
          <a href={mailto('igni Atlas')} className="landing-btn-secondary" title={CONTACT_EMAIL}>
            Write to us
          </a>
        </div>
      </section>

      <SiteFooter />
    </main>
  )
}
