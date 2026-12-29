import type { ReactNode } from 'react'
import {
  ArrowRightIcon,
  MailIcon,
  BookIcon,
  CheckIcon,
  GitCompareIcon,
  SearchIcon,
  ServerIcon,
  WorkflowIcon,
} from '@primer/octicons-react'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import {
  DOCCHAIN_PRICES,
  AUTOPILOT_PRICES,
  CALENDLY_URL,
  CONTACT_EMAIL,
  CODEINDEX_PRICES,
  COMPARE_AGENTCORE,
  FACTORY_PER_YEAR,
  FLEET_PRICES,
  PRODUCTS,
  SEAT_CEILINGS,
  SEAT_MINIMUM,
  SHOW_PRICE_ESTIMATOR,
  UNLIMITED,
  eur,
  eurK,
  eurSeat,
  graduatedPrice,
  marginalRates,
  perSeatLine,
  seatRange,
  mailto,
} from './site/siteData'
import { SiteFooter, SiteNav } from './site/SiteChrome'
import { ScenarioMock } from './site/Scenarios'
import { CodeIndexEval, FactoryEval } from './site/Evals'
import { CodeWindow } from './site/CodeWindow'
import { ProductVideos } from './site/Videos'
import { ChatEmbed } from './site/ChatEmbed'
import './landing-shared.css'
import './LandingPage.css'

/* ── A product page ───────────────────────────────────────────────
 *
 * One page per paid module, on the public site only. The landing page
 * says what igni is; these say what one module does, how it works, what
 * has been measured, what it needs, and what is not finished. The same
 * rules as the landing page: measured numbers say where they were
 * measured, illustrations say so, and anything not built yet says so on
 * the page. Facts come from the module's docs page.
 */

type Point = { title: string; desc: string }

type Product = {
  slug: string
  name: string
  icon: ReactNode
  tone: 'orange' | 'violet' | 'blue'
  /** One fact the reader needs before anything else, under the hero. */
  callout?: ReactNode
  status?: string
  title: string
  lead: string
  price: string
  licensed: string
  points: Point[]
  /** Ways to use the module, each with what it gives, and a short real sample. */
  ways?: { title: string; points: Point[]; code: { file: string; lang: string; code: string } }
  how: Point[]
  mock: string
  proofTitle: string
  proof: ReactNode
  needs: Point[]
  security: Point[]
  notYet: string[]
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
    icon: <SearchIcon size={20} />,
    tone: 'orange',
    title: 'Answers and reviews from a map of your code',
    lead: 'CodeIndex reads your repositories and gives igni’s agent a graph of them: every file and function, what calls what, and a summary, quality and security note for each. The agent queries the graph instead of searching text, so it answers more questions correctly and spends fewer tokens doing it.',
    price: perSeatLine(CODEINDEX_PRICES, 'developer'),
    licensed: 'Licensed on the developers who use it.',
    points: [
      { title: 'Questions about the whole codebase', desc: 'Which files reach a dangerous sink, what swallows errors, what is depended on but untested. The agent answers from the graph, with file and line.' },
      { title: 'A review on every pull request', desc: 'It reviews pull and merge requests on GitHub and GitLab and posts its findings as comments. You switch it on per repository and choose which kinds of comment it posts.' },
      { title: 'Plans that name the files', desc: 'While the index covers your commit, a plan that names fewer than two files goes back to the agent to be made concrete.' },
    ],
    how: [
      { title: 'A push or a merge request', desc: 'GitHub or GitLab tells CodeIndex through a signed webhook. An admin can also start a run.' },
      { title: 'The service indexes it', desc: 'It parses the code with tree-sitter, writes summaries on your own GPUs, and stores one changeset per commit.' },
      { title: 'Each machine builds its index', desc: 'The extension downloads the changeset for your commit and builds a local graph and embeddings, with no internet access.' },
      { title: 'The agent queries it', desc: 'Read-only queries against the local graph, through a specialist agent that writes them.' },
    ],
    mock: 'engineering',
    proofTitle: 'Measured against text search',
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
    icon: <BookIcon size={20} />,
    tone: 'orange',
    title: 'Typed records with every version kept and access decided by your rules',
    lead: 'DocChain keeps your organisation’s documents: the records your own app defines, such as risks, contracts or assessments, and the notes and decisions igni’s agent writes. Every version goes in a hash chain an auditor can check. Who may open each one is decided by rules you write, and each version records what it was built on. Your app uses it through an SDK; igni’s agent uses it through the archivist.',
    price: perSeatLine(DOCCHAIN_PRICES, 'person'),
    licensed: 'Licensed on the people who change documents, with each app counted as one. Readers are free.',
    points: [
      { title: 'Your own document types', desc: 'Fields, states and transitions as data: text, numbers, dates, choices with rules, people, tables, JSON read through paths, computed values, and values only one document may hold. Change a type while it runs; a field you remove keeps its history and can come back.' },
      { title: 'Every version kept', desc: 'Each version is hashed onto its document’s chain, with who wrote it and, for an app, whom it acted for. Deleting marks a document and keeps every version, so it can be undeleted; a purge removes it for good, only from the end of a chain, and leaves its last hash so a reference to it never silently breaks.' },
      { title: 'Access as rules', desc: 'Groups of a project or of the whole organisation, roles, person fields and conditions on fields and states. Carrying rules give the people named on a unit the records that reach it, as many hops away as you allow. A rule change takes effect at once, at a million documents too.' },
      { title: 'More than read and write', desc: 'Rules say who creates what, who deletes, who moves a document between states, and who may take your app’s own actions; one call answers who may. DocChain decides; your app acts.' },
      { title: 'Cypher over what you may open', desc: 'Read-only Cypher with your own parameters, paged lists and saved queries, always filtered to what the caller may open. A frozen export reads up to a million documents in pages, each held at its version when the export started.' },
      { title: 'Approvals and a decision ledger', desc: 'Who must approve, in stages, recorded in a hash-chained ledger that is never rewritten. Approvers may read what they decide on. When an approval is withdrawn, agents working on anything built on it stop.' },
      { title: 'Watches and webhooks', desc: 'Name a condition, a change, or moments such as 30, 7 and 1 days before a review at 09:00 in your time zone, and who to tell. DocChain tells them through a signed webhook or a stream; what happens next is yours.' },
      { title: 'Bulk loads and BI tables', desc: 'Up to 1,000 documents a call, all or nothing, keeping what holds, or as a dry run first. A table per type in your organisation’s own Postgres keeps your BI tool a second or two behind.' },
      { title: 'Libraries for other organisations', desc: 'Release a project’s documents, at the versions you choose, to the organisations you name. Each holds a read-only copy and relates its own records to it.' },
    ],
    ways: {
      title: 'With igni’s agent, or as your app’s backend',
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
    mock: 'risk',
    proofTitle: 'What has been measured',
    proof: (
      <div className="lp-prod-proof-note">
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
    icon: <ServerIcon size={20} />,
    tone: 'blue',
    status: 'In build',
    title: 'A cloud agent for every person and every app, each in its own VM',
    lead: 'Fleet runs a cloud agent for each person, each app and each end user of an app, in an isolated microVM on your servers. It keeps working when a laptop is closed, and your systems can reach it. An idle agent is paused, then suspended to disk, and woken when a person, a command, a service or its own schedule needs it.',
    callout: (
      <>
        <strong>Do you need Fleet to use agents? No.</strong> Every person gets a free
        agent in the igni app and CLI, running on their own machine, in the
        Apache-2.0 base. Fleet is for agents that run in the cloud on your servers:
        always on, isolated per person or app, and reachable by your systems.
      </>
    ),
    price: perSeatLine(FLEET_PRICES, 'person'),
    licensed: 'Licensed on the people who use it, with as many app agents included.',
    points: [
      { title: 'One cloud VM per person or app', desc: 'Each agent works in its own Firecracker microVM, with its own workspace. The VM is the boundary between people.' },
      { title: 'Idle agents cost nothing', desc: 'After 10 seconds idle a VM is paused; under memory pressure it is suspended to disk and its memory freed.' },
      { title: 'Reachable by your systems', desc: 'Your services send an agent messages, files and events, and an app’s agent can serve each of its end users separately.' },
    ],
    how: [
      { title: 'Something needs the agent', desc: 'A person connects, a service sends an event, a command arrives, or a task the agent scheduled comes due.' },
      { title: 'The gateway wakes it', desc: 'It checks who is asking and the licence, and wakes the VM on its node, or restores it from disk.' },
      { title: 'The agent works', desc: 'The same igni backend as the desktop app, in the agent’s own workspace, using your models.' },
      { title: 'It goes back to sleep', desc: 'Paused when idle, suspended under memory pressure or after a day, offloaded after seven days.' },
    ],
    mock: 'operations',
    proofTitle: 'Measured wake times',
    proof: (
      <div className="lp-prod-proof-note">
        <p>
          The real igni image doing real work through the gateway, on one bare-metal
          server (Google Cloud c3-highcpu-192-metal) running 100 agents with their volumes
          on shared storage, time to the first answer.
        </p>
        <div className="lp-table-wrap">
          <table className="lp-table">
            <thead>
              <tr>
                <th>Starting from</th>
                <th>Typical (p50)</th>
                <th>Slow (p95)</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Paused, back within 10 minutes</td><td>31 ms</td><td>41 ms</td></tr>
              <tr><td>Paused for over 15 minutes</td><td>40 ms</td><td>224 ms</td></tr>
              <tr><td>Suspended to disk</td><td>148 ms</td><td>287 ms</td></tr>
              <tr><td>Cold</td><td>135 ms</td><td>285 ms</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          At 200 and 300 agents the typical times stay within a few milliseconds of these. The slow
          ones are rare wakes held up in the gateway, not in the VM. Measure on your own hardware
          before you size a cluster.
        </p>
      </div>
    ),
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
    notYet: [
      'The node agent needs a real KVM host: it is a systemd unit on bare metal, not a container.',
      'The gateway image is one you build; Fleet ships signed binaries, not a runnable container.',
      'Hosts are registered by an operator rather than registering themselves.',
      'The organisation’s quota of awake time is recorded, not enforced.',
    ],
    prices: { kind: 'bands', unit: 'people', values: FLEET_PRICES, note: 'Fleet includes as many app agents as people licensed, at a time. An app\u2019s end users count as apps. Remove one and its place is free for a new one; past the cap, a new one is refused until you do or licence more people. Above 1,000 people there is no app cap.' },
    docs: [{ slug: 'fleet', title: 'Fleet: an agent in a microVM for every person and app' }],
    related: [{ href: COMPARE_AGENTCORE, title: 'igni + Fleet vs AWS Bedrock AgentCore' }],
  },
  {
    slug: 'factory',
    name: 'Factory',
    icon: <WorkflowIcon size={20} />,
    tone: 'violet',
    status: 'In build',
    title: 'A model for your domain, accepted only if it passes your test',
    lead: 'The Factory turns your own data into a model for one area of work, such as engineering, legal or risk. Your expert guides it as it builds and scores a dataset, fine-tunes an open-weight base model, and evaluates the result against a test you froze before tuning began. It runs inside your network and makes no external calls.',
    price: `${eurK(FACTORY_PER_YEAR)} a year for any number of models`,
    licensed: SHOW_PRICE_ESTIMATOR
      ? `Autopilot, on top: ${eurSeat(marginalRates(AUTOPILOT_PRICES)[0])} a person a year, less at scale.`
      : 'Autopilot, on top: priced on the people whose conversations it learns from.',
    points: [
      { title: 'Your test decides', desc: 'You freeze an evaluation set before anything is built. A model is accepted only if it passes it.' },
      { title: 'Yours to keep', desc: 'The weights, the dataset and the evaluation set. A model has no licence key and no expiry, and keeps running if you stop paying.' },
      { title: 'Autopilot, on top', desc: 'It learns from your users’ conversations inside your network and ships a new version only if it beats the one in production on your test.' },
    ],
    how: [
      { title: 'Your data', desc: 'It stays inside your network throughout.' },
      { title: 'Your test', desc: 'You freeze an evaluation set before tuning starts.' },
      { title: 'Tuning', desc: 'Your expert guides the Factory as it builds and scores a dataset, then fine-tunes the model.' },
      { title: 'Yours', desc: 'Weights, dataset and evaluation set. No licence key, no expiry.' },
    ],
    mock: 'legal',
    proofTitle: 'Measured on our own model',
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
      : `${eur.format(FACTORY_PER_YEAR)} a year for any number of models. Autopilot is priced on the people whose conversations it learns from, and is sold only with the Factory.` },
    docs: [{ slug: 'models-and-the-factory', title: 'Models and the Factory' }],
  },
]

function PriceBlock({ p }: { p: Product }) {
  if (p.prices.kind === 'flat') {
    return <p className="lp-prod-flat">{p.prices.note}</p>
  }
  const { unit, values, note } = p.prices
  if (!SHOW_PRICE_ESTIMATOR) {
    return <p className="lp-prod-flat">{`Priced on the ${unit} who use it. Ask us for a quote.${note ? ` ${note}` : ''}`}</p>
  }
  const perUnit = unit === 'developers' ? 'a developer' : 'a person'
  return (
    <div className="lp-table-wrap lp-prod-table">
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

export function ProductPage({ slug }: { slug: string }) {
  const p = PRODUCT_LIST.find((x) => x.slug === slug) ?? PRODUCT_LIST[0]
  useDocumentTitle(`${p.name}: ${p.title}`, p.lead)

  return (
    <main className={`landing landing--main lp lp-prod lp-prod--${p.tone}`}>
      <SiteNav />

      <section className="landing-hero lp-prod-hero">
        <span className="lp-prod-kicker">
          {p.icon} {p.name}
          {p.status && <em className="lp-pill lp-pill--build">{p.status}</em>}
        </span>
        <h2>{p.title}</h2>
        <p className="landing-hero-sub">{p.lead}</p>
        <div className="lp-hero-cta">
          <a href={CALENDLY_URL} className="landing-btn-primary" target="_blank" rel="noopener noreferrer">
            Schedule a call
          </a>
          <a href={mailto(`igni ${p.name}`)} className="landing-btn-secondary" title={CONTACT_EMAIL}>
            <MailIcon size={16} /> Email us
          </a>
          <a href={`/docs/${p.docs[0].slug}`} className="landing-btn-secondary">
            Read the docs
          </a>
        </div>
        <p className="lp-hero-note">
          {p.price}. {p.licensed}
        </p>
        {p.callout && <p className="lp-prod-callout">{p.callout}</p>}
      </section>

      <section className="landing-section lp-center">
        <div className="lp-prod-points">
          {p.points.map((x) => (
            <div key={x.title} className="lp-sec-card">
              <h4>{x.title}</h4>
              <p>{x.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* The module's explainer and developer films, where it has them. */}
      <ProductVideos product={p.slug} />

      {/* Fleet runs the igni behind a site's embedded chat. */}
      {p.slug === 'fleet' && (
        <section id="embed" className="landing-section lp-center">
          <span className="landing-section-label">In your product</span>
          <h3 className="lp-h3-tight">An igni of their own for each of your users, in your product</h3>
          <ChatEmbed />
        </section>
      )}

      {p.ways && (
        <section className="landing-section lp-center">
          <span className="landing-section-label">Two ways to use it</span>
          <h3 className="lp-h3-tight">{p.ways.title}</h3>
          <div className="lp-prod-ways">
            <div className="lp-prod-ways-list">
              {p.ways.points.map((x) => (
                <div key={x.title} className="lp-sec-card">
                  <h4>{x.title}</h4>
                  <p>{x.desc}</p>
                </div>
              ))}
            </div>
            <CodeWindow file={p.ways.code.file} lang={p.ways.code.lang} code={p.ways.code.code} />
          </div>
        </section>
      )}

      <section className="landing-section lp-center">
        <span className="landing-section-label">How it works</span>
        <div className="lp-prod-how">
          <ol className="lp-prod-steps">
            {p.how.map((x, i) => (
              <li key={x.title}>
                <span className="lp-step-n">{i + 1}</span>
                <div>
                  <h4>{x.title}</h4>
                  <p>{x.desc}</p>
                </div>
              </li>
            ))}
          </ol>
          <ScenarioMock id={p.mock} />
        </div>
      </section>

      <section className="landing-section lp-center">
        <span className="landing-section-label">Proof</span>
        <h3 className="lp-h3-tight">{p.proofTitle}</h3>
        {p.proof}
      </section>

      <section className="landing-section lp-center">
        <span className="landing-section-label">Running it</span>
        <div className="lp-prod-cols">
          <div>
            <h4 className="lp-prod-colhead">What it needs</h4>
            <ul className="lp-prod-list">
              {p.needs.map((x) => (
                <li key={x.title}>
                  <strong>{x.title}.</strong> {x.desc}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="lp-prod-colhead">Security</h4>
            <ul className="lp-prod-list">
              {p.security.map((x) => (
                <li key={x.title}>
                  <strong>{x.title}.</strong> {x.desc}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="lp-prod-notyet">
          <h4>Not finished yet</h4>
          <ul>
            {p.notYet.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="landing-section lp-center">
        <span className="landing-section-label">Price</span>
        <h3 className="lp-h3-tight">{p.price}</h3>
        <PriceBlock p={p} />
        <p className="lp-note">
          List prices in EUR per year, excluding VAT. Your integrator quotes the final
          price. No licence fee is due until a pilot meets the criteria you agree.{' '}
          <a href="/#pricing">{SHOW_PRICE_ESTIMATOR ? 'Estimate a deal' : 'Ask for a quote'}</a> or read <a href="/#start">how you buy</a>.
        </p>
        <div className="lp-prod-docs">
          {p.docs.map((d) => (
            <a key={d.slug} href={`/docs/${d.slug}`}>
              <CheckIcon size={14} /> {d.title}
            </a>
          ))}
          {p.related?.map((r) => (
            <a key={r.href} href={r.href}>
              <GitCompareIcon size={14} /> {r.title}
            </a>
          ))}
        </div>
      </section>

      <section className="landing-section lp-center">
        <span className="landing-section-label">The other modules</span>
        <div className="lp-prod-others">
          {PRODUCTS.filter((x) => x.slug !== p.slug).map((x) => (
            <a key={x.slug} href={`/${x.slug}`} className="lp-prod-other">
              <strong>{x.name}</strong>
              <span>{x.line}</span>
              <ArrowRightIcon size={14} />
            </a>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  )
}
