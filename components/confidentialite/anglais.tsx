// =========================================================================
// Page « Confidentialité », version anglaise
// -------------------------------------------------------------------------
// Traduction de la version française (francais.tsx) : les garder identiques.
// =========================================================================

import { LienEmail, LienExterne, Liste, Rubrique, Titre } from "./elements";

export function ConfidentialiteAnglais() {
  return (
    <>
      <Titre titre="Privacy" date="Last updated 29 December 2026" />
      <p className="mt-6 leading-relaxed text-foreground">
        Landed is a personal job application tracker published by Alexandre
        Bouchet. This page explains which data it uses, why, and how to delete
        it. It is a translation: the French version is the reference.
      </p>

      <Rubrique titre="Data we store">
        <Liste>
          <li>
            <strong>Your account</strong>: your email address and password,
            managed by Supabase, and the language you chose (French or English).
            Landed does not keep your password in plain text.
          </li>
          <li>
            <strong>Your applications and folders</strong>: what you enter, such
            as the company, role, status, dates, salary, job link and your notes.
          </li>
          <li>
            <strong>Your interviews</strong>: the date, time zone, duration,
            format, link, phone number or address, the people you are meeting and
            your preparation notes. And your calendar link, if you create one.
          </li>
          <li>
            <strong>Your contacts</strong>: the name and email address of the
            people you add to an application.
          </li>
          <li>
            <strong>Your CVs</strong>: the files you upload, with their name, size
            and format.
          </li>
          <li>
            <strong>Your Gmail connection</strong>, if you turn it on: see below.
          </li>
          <li>
            <strong>Your AI link</strong>, if you create one: a fingerprint from
            which the link cannot be recovered, the access you chose, the date it
            was last used and, for 90 days, the history of what the AI added or
            changed.
          </li>
        </Liste>
        <p>
          If you import a spreadsheet, the file is read in your browser: only the
          applications you confirm are saved. The name you sign your messages with
          stays in your browser until you log out.
        </p>
        <p>
          This data is used only to make Landed work. Each user can only access
          their own. Landed uses no advertising and no audience measurement tool:
          its cookies only keep you logged in, secure the connection to Gmail and
          remember the language you chose.
        </p>
      </Rubrique>

      <Rubrique titre="Gmail">
        <p>
          Connecting Gmail is optional. Access is <strong>read-only</strong>:
          Landed cannot send, change or delete your emails.
        </p>
        <Liste>
          <li>
            <strong>Why</strong>: to show, in each application, your 10 most recent
            emails with its contacts, and to flag the applications where a contact
            has written to you since you last looked.
          </li>
          <li>
            <strong>What is read</strong>: your Gmail address and, for emails
            exchanged with these contacts, the sender, recipients, subject, date,
            labels (to tell received from sent) and the short snippet provided by
            Gmail. Landed does not request the full text or the attachments. To
            flag new replies, only the sender and date of the emails are read.
          </li>
          <li>
            <strong>When</strong>: when you open an application or refresh its
            emails. And, to flag new replies, when you open Landed or come back to
            it, at most once every 5 minutes per browser (an interrupted check is
            started again). The addresses of the contacts concerned are then sent
            to Gmail to run the search.
          </li>
          <li>
            <strong>What is stored</strong>: your Gmail address and the access
            token provided by Google, encrypted, with the state and dates of the
            connection, and the date you last looked at the emails of each
            application. Your browser also keeps, until you log out of Landed, the
            time of the last check and the list of applications to flag. Your
            emails are never stored.
          </li>
        </Liste>
        <p>
          Data from Gmail is never sold, used for advertising or used to train
          artificial intelligence models. Nobody reads it, except with your
          explicit consent, for security reasons or if the law requires it.
        </p>
        <p>
          Landed&apos;s use of information received from Google APIs adheres to the{" "}
          <LienExterne href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </LienExterne>
          , including the Limited Use requirements.
        </p>
      </Rubrique>

      <Rubrique titre="Services we use">
        <p>Landed relies on four services, and no others:</p>
        <Liste>
          <li>
            <strong>Supabase</strong>: manages accounts and stores the data and
            CVs, on servers located in Frankfurt, Germany.
          </li>
          <li>
            <strong>Vercel</strong>: hosts the application, on servers located in
            the United States. Gmail emails pass through it to be displayed,
            without being stored there.
          </li>
          <li>
            <strong>Resend</strong>: sends the emails about your account
            (confirmation, new password) and the reminders. It receives your email
            address and, for reminders, the company, role, date and action of the
            follow-ups due and, the day before and the day of an interview, what
            you entered about it, including your notes. It receives no data from
            Gmail.
          </li>
          <li>
            <strong>Google</strong>: provides access to Gmail, only if you connect
            it.
          </li>
        </Liste>
      </Rubrique>

      <Rubrique titre="Your external calendar">
        <p>
          On the Calendar page, you can create a link to show your interviews in
          Google Calendar, Apple Calendar or Outlook. This is optional. The
          calendar you choose then receives the company, role, date, duration,
          format, link, phone number or address and the people you are meeting, but
          never your notes. Anyone who has this link can see this information: keep
          it to yourself. You can turn it off at any time on the same page; it stops
          working immediately.
        </p>
      </Rubrique>

      <Rubrique titre="Your AI (Claude, ChatGPT…)">
        <p>
          In your Profile, you can create a link to connect your own AI to Landed.
          This is optional: without this link, no AI has access to your data, and
          Landed does not use any.
        </p>
        <Liste>
          <li>
            <strong>What the AI can read</strong>: your applications in full
            (including contacts, salary and notes), your folders and your
            interviews, including preparation notes. Never your CVs, your account
            email address or your Gmail connection.
          </li>
          <li>
            <strong>What it can do</strong>: if you choose “Read and fill in”, add
            and change applications and interviews. It cannot delete anything.
          </li>
          <li>
            <strong>Where this data goes</strong>: what the AI reads in Landed is
            sent to the company that provides it (for example Anthropic for Claude
            or OpenAI for ChatGPT), under the terms of your account with them.
          </li>
          <li>
            <strong>Your emails and files</strong>: if you ask your AI to go
            through them, it does so with its own access, without going through
            Landed. Landed only receives what the AI saves in it.
          </li>
        </Liste>
        <p>
          Anyone who has this link has the same access: keep it to yourself. You can
          turn it off at any time in <strong>Profile → Your AI</strong>; it stops
          working immediately.
        </p>
      </Rubrique>

      <Rubrique titre="Disconnecting Gmail">
        <p>
          In Landed, open <strong>Profile → Connections</strong> and click
          “Disconnect”. Access is revoked with Google, then your Gmail address and
          the token are deleted from Landed. You can also remove access from{" "}
          <LienExterne href="https://myaccount.google.com/permissions">
            your Google account
          </LienExterne>
          .
        </p>
      </Rubrique>

      <Rubrique titre="Deleting your data">
        <p>
          Your data is kept until you delete it. You can delete your applications,
          folders and CVs yourself in the application.
        </p>
        <p>
          To delete everything, open <strong>Profile → Delete my account</strong>.
          Access to Gmail is revoked with Google, then your CV files, applications,
          folders, interviews and account are permanently erased. If Google does not
          respond at that moment, the deletion continues and Landed invites you to
          remove access from your Google account.
        </p>
        <p>
          To keep a copy of your applications, open the Applications page, then{" "}
          <strong>… → Export to Excel</strong>. To get a copy of your other data or a
          correction, or if deletion does not work, write to <LienEmail /> from your
          account&apos;s email address. You will receive a reply within one month at
          most.
        </p>
      </Rubrique>

      <Rubrique titre="Contact">
        <p>
          For any question: <LienEmail />. If this page changes, the date at the top
          is updated. If the use of your Gmail data changes, you will be asked for
          your consent first.
        </p>
      </Rubrique>
    </>
  );
}
