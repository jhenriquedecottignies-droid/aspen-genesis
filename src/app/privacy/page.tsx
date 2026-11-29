import type { Metadata } from "next";
import { PageHeader } from "@/ui/kit";

export const metadata: Metadata = { title: "Privacy & data — ASPEN demonstration" };

const H = ({ children }: { children: React.ReactNode }) => <h2 className="eyebrow mb-2 mt-8 text-fg">{children}</h2>;
const P = ({ children }: { children: React.ReactNode }) => <p className="mb-2 max-w-3xl text-sm leading-relaxed text-fg-muted">{children}</p>;
const L = ({ children }: { children: React.ReactNode }) => <li className="mb-1.5 text-sm leading-relaxed text-fg-muted">{children}</li>;

export default function Privacy() {
  return (
    <>
      <PageHeader eyebrow="ASPEN · Demonstration notice" title="Privacy & data" subtitle="What this evaluation prototype processes, for how long, and who else is involved. Plain language, not a legal policy." />
      <div className="rounded-md border border-review/40 bg-review-soft p-4 text-sm text-review" role="note">
        <b>Please do not enter personal, financial or confidential business information.</b> Payments are <b>simulated</b>: no real money moves. Use fictitious data only.
      </div>

      <H>What this is</H>
      <P>A public, no-login demonstration of ASPEN PASSPORT and ASPEN SENTINEL built for an evaluation. It is a prototype, not a production service.</P>

      <H>What we process</H>
      <ul className="max-w-3xl list-disc pl-5">
        <L><b>A random session id.</b> It is stored in your browser (<code className="font-mono text-[12px]">localStorage</code>) and in the database, and groups the fictitious agents, mandates, decisions and events of your session.</L>
        <L><b>A keyed hash of your network address</b>, used only to limit abuse (rate limits). It is computed with a secret key kept on the server and is <b>not stored with your session records</b>; it lives in short-lived rate-limit counters for about 2 days. It is a pseudonymous identifier, <b>not anonymous</b>.</L>
        <L><b>Text you type</b> in the custom mission box. Its first 160 characters are stored in your session events, and the full text is sent to the AI provider (see below).</L>
        <L><b>One strictly necessary cookie per session</b> (<code className="font-mono text-[12px]">aspen_adm_…</code>): an HttpOnly, SameSite=Strict, first-party cookie that proves your browser created the session, so that only it can change it (run demonstrations, approve operations, quarantine an agent, end the session). It is a random-looking token, valid for about 24 hours, never readable by page scripts and never sent to other sites. The session id alone only allows reading, and the interface shows only its last 4 characters.</L>
        <L>The demo has no accounts, no advertising, no analytics scripts and no tracking cookies. You can end a session and delete its data at any time with <b>End session</b>.</L>
      </ul>

      <H>Sent to an AI provider</H>
      <P>When real LLM agents run (demonstration A and the Authority Flow missions), the mission text, agent instructions and tool results of your session are sent to <b>OpenAI</b> through its API. Agent credentials and mandate ids are never sent. According to OpenAI&apos;s public documentation (checked 28 Nov 2026), API abuse-monitoring logs may be kept for up to 30 days; we have not verified the terms that apply to this account.</P>

      <H>How long we keep it</H>
      <P>A session is <b>meant</b> to last about 24 hours, but the system does <b>not</b> enforce an exact expiry: until the cleanup job runs, an older session stays reachable by anyone who has its id. The cleanup deletes sessions older than 24 hours when new sessions are created and once a day (06:00 UTC), so records usually disappear within about <b>48 hours</b>. This depends on that routine running: <b>no deletion time is guaranteed</b>. Rate-limit counters are cleaned by the same routine and expire after about 2 days. You can start a new isolated session at any time with <i>New session</i>.</P>

      <H>Other providers</H>
      <P>The demo is hosted on <b>Vercel</b> and its database on <b>Neon</b>. They may keep network logs, backups and history under their own terms and retention periods, which this project does not control and which were not individually verified.</P>

      <H>What this page does not say</H>
      <ul className="max-w-3xl list-disc pl-5">
        <L>It does not claim that no personal data is processed, that data is anonymous, or full compliance with any data-protection law (including Brazil&apos;s LGPD).</L>
        <L>A data controller and a privacy contact have <b>not yet been defined</b> (pending decision of the project owner); none is stated here.</L>
        <L>It does not cover the Hack Brasil event platform, which has its own privacy policy.</L>
      </ul>
      <P>A more detailed technical note is in the repository (<code className="font-mono text-[12px]">docs/PRIVACY_NOTE.md</code>).</P>
    </>
  );
}
