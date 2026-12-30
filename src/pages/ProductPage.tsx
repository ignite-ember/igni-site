import type { ComponentType, ReactNode } from 'react'
import { ArrowRightIcon } from '@primer/octicons-react'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import {
  DOCCHAIN_PRICES,
  AUTOPILOT_PRICES,
  CALENDLY_URL,
  CODEINDEX_PRICES,
  CODE_EVAL,
  COMPARE_AGENTCORE,
  FACTORY_PER_YEAR,
  FLEET_PRICES,
  FACTORY_EVAL,
  SEAT_CEILINGS,
  SEAT_MINIMUM,
  SHOW_PRICE_ESTIMATOR,
  factoryLine,
  UNLIMITED,
  eur,
  eurSeat,
  graduatedPrice,
  marginalRates,
  perSeatLine,
  seatRange,
  mailto,
} from './site/siteData'
import { SiteFooter, SiteNav } from './site/SiteChrome'
import { SectionHead, StatRow } from './site/Sections'
import { MODULES } from './site/moduleTiles'
import { Tile } from './site/Story'
import { CodeIndexEval, FactoryEval, WakeTimes } from './site/Evals'
import { CodeWindow } from './site/CodeWindow'
import { ProductVideos } from './site/Videos'
import { ProductStage, type DrawingProps, type StageScene } from './site/stages/ProductStage'
import { CodeStage } from './site/stages/CodeStage'
import { DocStage } from './site/stages/DocStage'
import { FleetStage } from './site/stages/FleetStage'
import { FactoryStage } from './site/stages/FactoryStage'
import { useLean } from './site/lean'
import './landing-shared.css'
import './LandingPage.css'
import './LandingApple.css'
import './ProductPage.css'

/* ── A product page ───────────────────────────────────────────────
 *
 * One page per paid module, on the public site only, in the landing page's
 * look (LandingApple.css). The landing page says what igni is; these say
 * what one module does, show it at work, what has been measured and what it
 * needs. One idea a screen; the detail is folded. The same rules as the
 * landing page: measured numbers say where they were measured, illustrations
 * say so, and what is not finished is on the page. Facts come from the
 * module's docs page.
 */

type Point = { title: string; desc: string }

type Product = {
  slug: string
  name: string
  status?: string
  /** What the browser tab and a search result say. */
  title: string
  lead: string
  /** What the page itself opens with: a few words, the last of them bright. */
  headline: [plain: string, bright: string]
  sub: string
  price: string
  licensed: string
  /** The module at work: one drawing through a few scenes. */
  stage: { Drawing: ComponentType<DrawingProps>; scenes: StageScene[] }
  points: { title: string; items: (Point & { href?: string })[]; note?: ReactNode }
  /** Ways to use the module, each with what it gives, and a short real sample. */
  ways?: { title: string; points: Point[]; code: { file: string; lang: string; code: string } }
  how: Point[]
  proofTitle: ReactNode
  proof: ReactNode
  needs: Point[]
  security: Point[]
  /** What is not finished, when the page lists it. */
  notYet?: string[]
  prices:
    | { kind: 'bands'; unit: string; values: number[]; note?: string }
    | { kind: 'flat'; note: string }
  docs: { slug: string; title: string }[]
  /** Other pages on the site worth reading next, shown beside the docs. */
  related?: { href: string; title: string }[]
}

const PRODUCT_LIST: Product[] = [
  {
    slug: 'codeindex',
    name: 'CodeIndex',
    title: 'Answers and reviews from a map of your code',
    lead: 'CodeIndex reads your repositories and gives igni’s agent a graph of them: every file and function, what calls what, and a summary, quality and security note for each. The agent queries the graph instead of searching text, so it answers more questions correctly and spends fewer tokens doing it.',
    price: perSeatLine(CODEINDEX_PRICES, 'developer'),
    licensed: 'Licensed on the developers who use it.',
    headline: ['Ask your', 'whole codebase.'],
    sub: 'CodeIndex turns your repositories into a graph that igni’s agent can question. It gets more answers right than with text search, for fewer tokens.',
    stage: {
      Drawing: CodeStage,
      scenes: [
        {
          name: 'Why',
          title: 'Search finds words. This finds answers.',
          line: `The same agent on the same ${CODE_EVAL.questions} questions: once with ripgrep, the text search Claude Code uses, and once with CodeIndex.`,
          stay: 11,
          note: `Scores and tokens measured on ${CODE_EVAL.repositories} repositories. The code is an illustration.`,
        },
        { name: 'Read', title: 'It reads everything once.', line: 'Every file and function, and what calls what, with a summary, a quality note and a security note for each.', stay: 7 },
        { name: 'Ask', title: 'Ask how it all connects.', line: 'Who calls this, what swallows errors, what is untested. Answered with file and line.', stay: 9 },
        { name: 'Review', title: 'Every pull request, reviewed.', line: 'It follows a change to everything that depends on it, and comments on GitHub or GitLab.', stay: 10 },
        { name: 'Plan', title: 'Plans that name the files.', line: 'A plan that names fewer than two goes back to the agent to be made concrete.', stay: 9 },
      ],
    },
    points: {
      title: 'It never leaves your network.',
      items: [
        { title: 'Your GPUs write it', desc: 'Parsing, summaries and embeddings all run inside your network. Nothing is sent to a model API.' },
        { title: 'Your machine holds it', desc: 'Each developer has a local graph of the commit they have checked out, with no internet access needed.' },
        { title: 'You choose what it says', desc: 'Reviews are switched on per repository, and you pick which kinds of comment it posts.' },
      ],
    },
    how: [
      { title: 'A push or a merge request', desc: 'GitHub or GitLab tells CodeIndex through a signed webhook. An admin can also start a run.' },
      { title: 'The service indexes it', desc: 'It parses the code with tree-sitter, writes summaries on your own GPUs, and stores one changeset per commit.' },
      { title: 'Each machine builds its index', desc: 'The extension downloads the changeset for your commit and builds a local graph and embeddings, with no internet access.' },
      { title: 'The agent queries it', desc: 'Read-only queries against the local graph, through a specialist agent that writes them.' },
    ],
    proofTitle: <>Better on every kind<br /> of question.</>,
    proof: <CodeIndexEval />,
    needs: [
      { title: 'igni server', desc: 'CodeIndex registers with it and ships its extension through it.' },
      { title: 'A GPU pool for indexing', desc: 'Summaries are written by models on your own inference nodes, in a pool of their own.' },
      { title: 'GitHub or GitLab', desc: 'Self-hosted or cloud, able to reach CodeIndex with webhooks.' },
      { title: 'PostgreSQL, Redis and an object store', desc: 'For the service, its queue and the changesets.' },
    ],
    security: [
      { title: 'Indexed on your hardware', desc: 'Parsing, summaries and embeddings all run inside your network. Nothing is sent to a model API.' },
      { title: 'A copy on each developer’s machine', desc: 'Each machine holds a local graph of the code it has checked out, including the security notes. Treat it like the source itself.' },
      { title: 'Read-only queries', desc: 'The agent’s queries are checked, and anything that writes is refused. Results are capped at 500 rows.' },
    ],
    notYet: [
      'There is no Helm chart for CodeIndex yet. Your integrator deploys it from the image.',
      'When you move to a new commit, the local index holds only what that commit changed until the rest is carried over.',
      'Indexing every branch from the start is built for GitHub; on GitLab it indexes the default branch.',
      'The local index has not yet been run on Windows.',
    ],
    prices: { kind: 'bands', unit: 'developers', values: CODEINDEX_PRICES },
    docs: [{ slug: 'codeindex', title: 'CodeIndex: a queryable graph of your code' }],
  },
  {
    slug: 'docchain',
    name: 'DocChain',
    title: 'Typed records with every version kept and access decided by your rules',
    lead: 'DocChain keeps your organisation’s documents: the records your own app defines, such as risks, contracts or assessments, and the notes and decisions igni’s agent writes. Every version goes in a hash chain an auditor can check. Who may open each one is decided by rules you write, and each version records what it was built on. Your app uses it through an SDK; igni’s agent uses it through the archivist.',
    price: perSeatLine(DOCCHAIN_PRICES, 'person'),
    licensed: 'Licensed on the people who change documents, with each app counted as one. Readers are free.',
    headline: ['Every record. Every version.', 'Your rules.'],
    sub: 'DocChain keeps your organisation’s records, knows what each one was built on, and shows each person only what your rules allow.',
    stage: {
      Drawing: DocStage,
      scenes: [
        { name: 'Versions', title: 'Nothing is ever overwritten.', line: 'Each version is chained to the one before it, with who wrote it and for whom. An auditor can check the chain.', stay: 8 },
        { name: 'Changes', title: 'A change finds what it touches.', line: 'When a source changes, everything built on it goes out of date and joins its owner’s queue.', stay: 9 },
        { name: 'Approvals', title: 'Approved, on the record.', line: 'Who must approve, in stages, in a ledger that is never rewritten.', stay: 9 },
        { name: 'Access', title: 'Everyone sees only their own.', line: 'Every read asks your rules. A record you may not open looks like one that does not exist.', stay: 9 },
      ],
    },
    points: {
      title: 'Made for your own records.',
      items: [
        { title: 'Your own types', desc: 'Fields, states and transitions as data. Change a type while it runs; a field you remove keeps its history.', href: '/docs/docchain/document-types' },
        { title: 'Deleting is not losing', desc: 'A deleted document keeps every version, so it can be undeleted. A purge removes it for good.', href: '/docs/docchain' },
        { title: 'Access as rules', desc: 'By group, role, person, field or state, or by how records relate. A change takes effect at once.', href: '/docs/docchain/access' },
        { title: 'Questions across all of it', desc: 'Read-only Cypher, paged lists and saved queries, always filtered to what the caller may open.', href: '/docs/docchain/the-sdk' },
        { title: 'It tells who should know', desc: 'Watch a condition, a change or a date such as 30 days before a review, by webhook or stream.', href: '/docs/docchain/watches' },
        { title: 'In bulk, and out again', desc: 'Load 1,000 documents a call, export a million, and keep your BI tool a second or two behind.', href: '/docs/docchain/bulk-and-consistency' },
      ],
    },
    ways: {
      title: 'With igni’s agent, or as your app’s backend.',
      points: [
        { title: 'With igni’s agent', desc: 'The archivist writes drafts, searches only what the person may open, and records the exact versions it read as candidate sources. It publishes only when asked. When a source changes, what was built on it goes stale and joins its owner’s queue.' },
        { title: 'As your app’s backend', desc: 'A Python and TypeScript SDK over an HTTP API: your own types, a graph per organisation, bulk loads, Cypher, watches, webhooks and BI tables. Your app calls as itself, as one of its end users, or for a person it acts for, and each version records which.' },
      ],
      code: {
        file: 'intake.py',
        lang: 'Python · doc_chain',
        code: `app = App("intake", server=IGNI_URL, key_file="intake.pem")

async with DocChain.as_app(app, DOCCHAIN_URL) as doc_chain:
    # your own type: fields, states, who may read it
    await doc_chain.define_type(project, "incident", incident)

    # load a batch, keep what holds, see what was refused
    done = await doc_chain.bulk_documents(project, rows, keep_going=True)
    for refused in done.refused:
        print(refused.name, refused.detail)

    # a page of what this caller may open
    page = await doc_chain.graph.cypher(GraphCypherQuery(
        project_id=project,
        cypher="MATCH (i:Incident) WHERE i.f_severity >= $least "
               "RETURN i.slug AS slug ORDER BY i.updated_at DESC",
        parameters={"least": 4},
    ))`,
      },
    },
    how: [
      { title: 'A version is written', desc: 'By a person, your app or the agent: checked against the type, the writer’s rights and any value only one document may hold, then hashed onto the document’s chain.' },
      { title: 'The graph follows', desc: 'Its fields, relations and access go into the organisation’s own graph, in the same request unless the caller asks for eventual consistency. Postgres stays the record; the graph can always be rebuilt from it.' },
      { title: 'Every read is filtered', desc: 'Opening a document, a list, a search, a Cypher query or an export: each asks the same rules, at the moment it is asked.' },
      { title: 'Whoever should know is told', desc: 'Watches tell the people and systems you named, approvals stop what depends on a withdrawn one, and the BI tables catch up.' },
    ],
    proofTitle: <>A million documents.<br /> 9.5 ms to open one.</>,
    proof: (
      <>
        <StatRow
          stats={[
            { value: '9.5 ms', label: 'To open one document.' },
            { value: '54 ms', label: 'To list a page of 100, filtered to what the reader may see.' },
            { value: '18 ms', label: 'To say who has access to a document, and why.' },
            { value: '14 ms', label: 'To change an access rule, at a million documents.' },
          ]}
        />
        <details className="ap-more">
          <summary>Every measurement, and how it was taken</summary>
          <div className="pp-measured">
            <p>
              Access decided at read time, through the service&rsquo;s own API, on one Mac:
              a tree of 1,111 units, documents of three types placed in it, a reader with a
              group, a rule and named documents. Medians.
            </p>
            <div className="lp-table-wrap">
              <table className="lp-table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>100,000 documents</th>
                    <th>1,000,000 documents</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td>Open one document</td><td>8.2 ms</td><td>9.5 ms</td></tr>
                  <tr><td>A list page of 100</td><td>35 ms</td><td>54 ms</td></tr>
                  <tr><td>Who has access to a document, and why</td><td>18 ms</td><td>18 ms</td></tr>
                  <tr><td>Change an access rule</td><td>17 ms</td><td>14 ms</td></tr>
                  <tr><td>Add or remove a group member</td><td>20 ms</td><td>18 ms</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Loading and writing, on one 4-vCPU cloud machine running the service, Postgres,
              the graph and the embedder together.
            </p>
            <div className="lp-table-wrap">
              <table className="lp-table">
                <thead>
                  <tr>
                    <th>Work</th>
                    <th>Measured</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td>Load 10,019 documents in bulk calls</td><td>618 s</td></tr>
                  <tr><td>Release them as a library</td><td>4.2 s</td></tr>
                  <tr><td>Writes, one worker, one call at a time</td><td>18 a second with search on, 24 off</td></tr>
                  <tr><td>Writes, four workers, four calls at once</td><td>29 a second with search on, 38 off</td></tr>
                </tbody>
              </table>
            </div>
            <p>
              Every change to access costs the same at any size. And behaviour you can check
              in your evaluation: search never shows a document you may not open, and a link
              whose far end you cannot open is counted, not hidden.
            </p>
          </div>
        </details>
      </>
    ),
    needs: [
      { title: 'The documents service', desc: 'A deployment of its own beside igni server, on its own hostname.' },
      { title: 'PostgreSQL and Redis', desc: 'Each organisation gets its own database for documents and its own Redis database for drafts.' },
      { title: 'A graph: DozerDB or Neo4j', desc: 'Each organisation has its own graph database; many share one DozerDB or Neo4j Enterprise server. It is rebuilt from Postgres whenever needed.' },
      { title: 'Optional: an embedder', desc: 'Turns on search by meaning. Without it, everything else works, and search says it is not set up.' },
    ],
    security: [
      { title: 'It holds no passwords', desc: 'It checks the tokens igni server signs and never issues its own. No secret is shared between the two services.' },
      { title: 'One database per organisation', desc: 'Organisations’ documents are kept apart in separate databases and separate graphs, not only separate rows.' },
      { title: 'Readers see only what they may', desc: 'Every route and every query checks access, and a document you may not open looks the same as one that does not exist.' },
      { title: 'Admins see the whole picture', desc: 'An organisation’s admins see every document, rule and watch on DocChain’s own site, and each document they open there is logged.' },
    ],
    notYet: [
      'There is no Helm chart for the documents service yet. Your integrator deploys it.',
      'Its databases are not covered by the server’s built-in backup yet.',
    ],
    prices: { kind: 'bands', unit: 'people', values: DOCCHAIN_PRICES },
    docs: [
      { slug: 'docchain', title: 'DocChain overview' },
      { slug: 'docchain/document-types', title: 'Document types' },
      { slug: 'docchain/access', title: 'Access' },
      { slug: 'docchain/bulk-and-consistency', title: 'Bulk and consistency' },
      { slug: 'docchain/exports', title: 'Exports' },
      { slug: 'docchain/watches', title: 'Watches' },
      { slug: 'docchain/the-sdk', title: 'The SDK' },
      { slug: 'running-the-documents-service', title: 'Running the documents service' },
    ],
  },
  {
    slug: 'fleet',
    name: 'Fleet',
    title: 'A cloud agent for every person and every app, each in its own VM',
    lead: 'Fleet runs a cloud agent for each person, each app and each end user of an app, in an isolated microVM on your servers. It keeps working when a laptop is closed, and your systems can reach it. An idle agent is paused, then suspended to disk, and woken when a person, a command, a service or its own schedule needs it.',
    price: perSeatLine(FLEET_PRICES, 'person'),
    licensed: 'Licensed on the people who use it, with as many app agents included.',
    headline: ['A cloud agent', 'for everyone.'],
    sub: 'One for each person and each app, in its own VM on your servers. It keeps working with the laptop closed, and sleeps when nobody needs it.',
    stage: {
      Drawing: FleetStage,
      scenes: [
        { name: 'One each', title: 'One for every person and app.', line: 'Each agent has its own microVM and its own workspace. The VM is the boundary between people.', stay: 8 },
        { name: 'Wake', title: 'Awake before you notice.', line: 'A paused agent typically answers in 31 ms, for a person, a service or its own schedule.', stay: 9 },
        { name: 'Work', title: 'It works while you do not.', line: 'The same igni as on the desktop, on your models, with the laptop closed.', stay: 8 },
        { name: 'Sleep', title: 'Asleep, it costs nothing.', line: 'Paused after 10 seconds idle, suspended to disk when memory is short, woken when needed.', stay: 9 },
      ],
    },
    points: {
      title: 'Isolated. Encrypted. Reachable.',
      items: [
        { title: 'A wall around each one', desc: 'Every agent runs in its own Firecracker microVM. No two people, and no two apps, share a machine.' },
        { title: 'Its own key', desc: 'Volumes and suspended memory are encrypted per VM, with keys held in your own key service.' },
        { title: 'Open to your systems', desc: 'Your services send it messages, files and events. An app’s agent can serve each of its users separately.' },
      ],
      note: (
        <>
          <strong>Do you need Fleet to use agents? No.</strong> Everyone gets a free agent in
          the igni app and CLI, on their own machine. Fleet is for agents that live on your servers.
        </>
      ),
    },
    how: [
      { title: 'Something needs the agent', desc: 'A person connects, a service sends an event, a command arrives, or a task the agent scheduled comes due.' },
      { title: 'The gateway wakes it', desc: 'It checks who is asking and the licence, and wakes the VM on its node, or restores it from disk.' },
      { title: 'The agent works', desc: 'The same igni backend as the desktop app, in the agent’s own workspace, using your models.' },
      { title: 'It goes back to sleep', desc: 'Paused when idle, suspended under memory pressure or after a day, offloaded after seven days.' },
    ],
    proofTitle: <>From paused to answering,<br /> in 31 ms.</>,
    proof: <WakeTimes />,
    needs: [
      { title: 'Linux hosts with KVM', desc: 'x86_64, bare metal with local NVMe recommended. Arm is not supported yet.' },
      { title: 'Encrypted storage', desc: 'ext4 with encryption for VM state, and shared storage for volumes so a VM can move between hosts.' },
      { title: 'A key service', desc: 'Vault or OpenBao, which holds the keys that encrypt every VM.' },
      { title: 'PostgreSQL', desc: 'For the gateway.' },
    ],
    security: [
      { title: 'The VM is the boundary', desc: 'Each person’s or app’s agent runs in its own microVM under Firecracker’s jailer and its seccomp policy.' },
      { title: 'Encrypted at rest', desc: 'Volumes and suspended memory are encrypted per VM.' },
      { title: 'No network inside the guest agent', desc: 'The agent inside each VM talks to its host only over vsock.' },
    ],
    prices: { kind: 'bands', unit: 'people', values: FLEET_PRICES, note: 'Fleet includes as many app agents as people licensed, at a time. An app\u2019s end users count as apps. Remove one and its place is free for a new one; past the cap, a new one is refused until you do or licence more people. Above 1,000 people there is no app cap.' },
    docs: [{ slug: 'fleet', title: 'Fleet: an agent in a microVM for every person and app' }],
    related: [{ href: COMPARE_AGENTCORE, title: 'igni + Fleet vs AWS Bedrock AgentCore' }],
  },
  {
    slug: 'factory',
    name: 'Factory',
    status: 'In build',
    title: 'A model for your domain, accepted only if it passes your test',
    lead: 'The Factory turns your own data into a model for one area of work, such as engineering, legal or risk. Your expert guides it as it builds and scores a dataset, fine-tunes an open-weight base model, and evaluates the result against a test you froze before tuning began. It runs inside your network and makes no external calls.',
    price: factoryLine(),
    licensed: SHOW_PRICE_ESTIMATOR
      ? `Autopilot, on top: ${eurSeat(marginalRates(AUTOPILOT_PRICES)[0])} a person a year, less at scale.`
      : '',
    headline: ['Your own model.', 'Proven on your test.'],
    sub: 'The Factory tunes an open-weight model on your data, and you accept it only if it passes a test you froze first. With Autopilot, now in build, every conversation makes it better.',
    stage: {
      Drawing: FactoryStage,
      scenes: [
        { name: 'Data', title: 'It starts with your data.', line: 'Your expert guides the Factory as it builds examples, scores each one and keeps the good ones.', stay: 8 },
        { name: 'Test', title: 'You freeze the test first.', line: `Before any tuning. Ours, for igni 1.0 4B, was ${FACTORY_EVAL.total} scenarios the model had never seen.`, stay: 7 },
        { name: 'Tune', title: 'Then the model has to pass it.', line: `igni 1.0 4B went from ${FACTORY_EVAL.base} scenarios passed to ${FACTORY_EVAL.tuned}.`, stay: 9 },
        {
          name: 'Learn',
          title: 'It learns from every conversation.',
          line: 'Autopilot studies each one, adds what it learned to your dataset and tunes the next version. Nobody has to press a button.',
          stay: 13,
          note: 'Autopilot is in build. Illustration.',
        },
        { name: 'Keep', title: 'And it is yours.', line: 'No licence key and no expiry. It keeps running if you stop paying.', stay: 7 },
      ],
    },
    points: {
      title: 'Built where your data is.',
      items: [
        { title: 'Nothing goes out', desc: 'It makes no external calls. Building the data, judging it and tuning all run on your own hardware.' },
        { title: 'It never stops learning', desc: 'Autopilot, in build, turns your people’s conversations into new examples and a better model. A version ships only if it beats the last one on your test.' },
        { title: 'Your base, your choice', desc: 'igni 1.0 is tuned from Qwen. Another open-weight base can be used where your policy requires.' },
      ],
    },
    how: [
      { title: 'Your data', desc: 'It stays inside your network throughout.' },
      { title: 'Your test', desc: 'You freeze an evaluation set before tuning starts.' },
      { title: 'Tuning', desc: 'Your expert guides the Factory as it builds and scores a dataset, then fine-tunes the model.' },
      { title: 'Yours', desc: 'Weights, dataset and evaluation set. No licence key, no expiry.' },
    ],
    proofTitle: <>We built our own<br /> model with it.</>,
    proof: <FactoryEval />,
    needs: [
      { title: 'GPUs', desc: 'On servers you own or dedicated GPUs you rent, for tuning and for evaluation.' },
      { title: 'An open-weight base model', desc: 'You choose it. igni 1.0 is tuned from Qwen; another base can be used where your policy requires.' },
      { title: 'Your expert, and your test', desc: 'Someone who knows the work to guide the dataset, and an evaluation set they freeze first.' },
    ],
    security: [
      { title: 'No external calls', desc: 'Generating data, judging it and tuning all use models on your own hardware. Nothing is sent to a hosted model.' },
      { title: 'Your data stays where it is', desc: 'The dataset is built from your data inside your network and stays there.' },
      { title: 'No kill switch in the model', desc: 'A model the Factory delivers carries no licence check, so it keeps running whatever happens to the licence.' },
    ],
    notYet: [
      'The Factory you run in your own network is being packaged. igni 1.0 4B was built with its pipeline at Ignite Ember.',
      'Autopilot is in build.',
    ],
    prices: { kind: 'flat', note: SHOW_PRICE_ESTIMATOR
      ? `${eur.format(FACTORY_PER_YEAR)} a year for any number of models. Autopilot is from ${eurSeat(marginalRates(AUTOPILOT_PRICES)[0])} a person a year, graduated by headcount, and is sold only with the Factory.`
      : `Autopilot is priced on the people whose conversations it learns from, and is sold only with the Factory.` },
    docs: [{ slug: 'models-and-the-factory', title: 'Models and the Factory' }],
  },
]

/** Without the call to ask for a quote: the button under it says that. */
const priceTitle = (price: string) => `${price.replace(/[.,]? ?Ask us for a quote\.?$/, '')}.`

function PriceBlock({ p }: { p: Product }) {
  if (p.prices.kind === 'flat') {
    return <p className="pp-flat">{p.prices.note}</p>
  }
  const { unit, values, note } = p.prices
  if (!SHOW_PRICE_ESTIMATOR) {
    // The heading above has said what it is priced on.
    return note ? <p className="pp-flat">{note}</p> : null
  }
  const perUnit = unit === 'developers' ? 'a developer' : 'a person'
  return (
    <div className="lp-table-wrap pp-table">
      <table className="lp-table lp-ratecard">
        <thead>
          <tr>
            <th>Team size</th>
            <th>Rate, {perUnit} a year</th>
            <th>At the top of the band</th>
          </tr>
        </thead>
        <tbody>
          {SEAT_CEILINGS.map((_, i) => (
            <tr key={i}>
              <td>{seatRange(i)}</td>
              <td>{eurSeat(marginalRates(values)[i])}</td>
              <td>{eur.format(values[i])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="lp-note">
        Graduated: each band&rsquo;s rate applies only to the people in it, so the fee is
        the sum across the bands your team spans — adding people never reprices those
        below them. It starts at a {SEAT_MINIMUM}-seat minimum (a smaller team is billed
        as {SEAT_MINIMUM}), so the smallest licence is{' '}
        {eur.format(graduatedPrice(values, SEAT_MINIMUM))} a year. The per-seat rate keeps
        falling as the team grows, reaching the ceiling of {eur.format(values[UNLIMITED])} a
        year at 3,000 people; above 3,000 the licence is a flat fee.{note ? ` ${note}` : ''}
      </p>
    </div>
  )
}

function PointList({ items }: { items: Point[] }) {
  return (
    <ul className="pp-list">
      {items.map((x) => (
        <li key={x.title}>
          <strong>{x.title}</strong>
          <p>{x.desc}</p>
        </li>
      ))}
    </ul>
  )
}

export function ProductPage({ slug }: { slug: string }) {
  const p = PRODUCT_LIST.find((x) => x.slug === slug) ?? PRODUCT_LIST[0]
  useDocumentTitle(`${p.name}: ${p.title}`, p.lead)
  useLean('.ap')

  return (
    <main className="landing landing--main lp ap pp">
      <SiteNav />

      <section className="landing-hero">
        <p className="pp-name">
          {p.name}
          {p.status && <em className="lp-pill lp-pill--build">{p.status}</em>}
        </p>
        <h2>
          {p.headline[0]} <span className="landing-hero-gradient">{p.headline[1]}</span>
        </h2>
        <p className="landing-hero-sub">{p.sub}</p>
        <div className="lp-hero-cta">
          <a href={CALENDLY_URL} className="landing-btn-primary" target="_blank" rel="noopener noreferrer">
            Schedule a call
          </a>
          <a href={`/docs/${p.docs[0].slug}`} className="landing-btn-secondary">
            Read the docs
          </a>
        </div>
      </section>

      {/* Keyed: another module's page starts its own drawing from the top. */}
      <ProductStage key={p.slug} label="How it works" scenes={p.stage.scenes} Drawing={p.stage.Drawing} />

      <section className="landing-section lp-center">
        <SectionHead label={p.name} title={p.points.title} />
        <div className="pp-points">
          {p.points.items.map((x) => (
            <div key={x.title} className="lp-sec-card">
              <h4>
                {x.href ? (
                  <a href={x.href}>
                    {x.title} <ArrowRightIcon size={16} />
                  </a>
                ) : (
                  x.title
                )}
              </h4>
              <p>{x.desc}</p>
            </div>
          ))}
        </div>
        {p.points.note && <p className="pp-aside">{p.points.note}</p>}
      </section>

      <div className="ap-band">
        <section className="landing-section lp-center" id="proof">
          <SectionHead label="Measured" title={p.proofTitle} />
          {p.proof}
        </section>
      </div>

      {p.ways && (
        <section className="landing-section lp-center">
          <SectionHead label="Two ways to use it" title={p.ways.title} />
          <div className="pp-ways">
            <PointList items={p.ways.points} />
            <CodeWindow file={p.ways.code.file} lang={p.ways.code.lang} code={p.ways.code.code} />
          </div>
        </section>
      )}

      {/* The module's explainer and developer films, where it has them. */}
      <ProductVideos product={p.slug} />

      {/* On the grey only when a white section parts it from the figures. */}
      <div className={p.ways || p.slug === 'fleet' ? 'ap-band' : undefined}>
        <section className="landing-section lp-center" id="running">
          <SectionHead label="Running it" title="On your own servers." />
          <div className="pp-cols">
            <div>
              <h4>What it needs</h4>
              <PointList items={p.needs} />
            </div>
            <div>
              <h4>What keeps it safe</h4>
              <PointList items={p.security} />
            </div>
          </div>
          <div className="pp-folds">
            <details className="ap-more">
              <summary>How it works, step by step</summary>
              <ol className="pp-steps">
                {p.how.map((x) => (
                  <li key={x.title}>
                    <strong>{x.title}</strong>
                    <p>{x.desc}</p>
                  </li>
                ))}
              </ol>
            </details>
            {p.notYet && (
              <details className="ap-more pp-notyet">
                <summary>Not finished yet</summary>
                <ul>
                  {p.notYet.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </section>
      </div>

      <section className="landing-section lp-center pp-price" id="price">
        <SectionHead label="Price" title={priceTitle(p.price)} />
        <PriceBlock p={p} />
        <p className="lp-note">
          {p.licensed} Your integrator quotes the final price, and no licence fee is due until a
          pilot meets the criteria you agree. <a href="/#start">How you buy</a>
        </p>
        <div className="lp-hero-cta">
          <a href={mailto(`igni ${p.name}`)} className="landing-btn-primary">
            Ask for a quote
          </a>
          <a href={CALENDLY_URL} className="landing-btn-secondary" target="_blank" rel="noopener noreferrer">
            Schedule a call
          </a>
        </div>
        <div className="pp-docs">
          {p.docs.map((d) => (
            <a key={d.slug} href={`/docs/${d.slug}`}>
              {d.title}
            </a>
          ))}
          {p.related?.map((r) => (
            <a key={r.href} href={r.href}>
              {r.title}
            </a>
          ))}
        </div>
      </section>

      <div className="ap-band">
        <section className="landing-section lp-center">
          <SectionHead label="The other modules" title="Better together." />
          <div className="ap-row pp-others">
            {MODULES.filter((m) => m.href !== `/${p.slug}`).map((m) => (
              <Tile key={m.name} kind="module" name={m.name} href={m.href} line={m.line}>
                {m.drawing}
              </Tile>
            ))}
          </div>
        </section>
      </div>

      <SiteFooter />
    </main>
  )
}
