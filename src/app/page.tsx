import type { ReactNode } from "react";
import { AmericanFlag } from "@/components/american-flag";
import { AppearanceControls } from "@/components/appearance-controls";
import { ContactForm } from "@/components/contact-form";
import { DotStage } from "@/components/dot-stage";
import type { ShapeName } from "@/components/dot-stage/shapes";
import { X_PROFILE_URL } from "@/lib/x-posts";
import styles from "./page.module.css";

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={styles.link}>
      {children}
    </a>
  );
}

type Project = {
  name: string;
  shape: ShapeName;
  text: ReactNode;
  href: string;
};

const PROJECTS: Project[] = [
  {
    name: "Arbor",
    shape: "arbor",
    href: "https://arborhomeschool.com",
    text: (
      <>
        A whole homeschool year, planned around your kid. Built with my wife,{" "}
        <TextLink href="https://shelbyhanson.com">Shelby</TextLink>.
      </>
    ),
  },
  {
    name: "PlayoffSim",
    shape: "playoffsim",
    href: "https://playoffsim.com",
    text: "Live brackets as if the playoffs started today. Simulate the rest.",
  },
  {
    name: "Faith Lab",
    shape: "faith-lab",
    href: "https://faithlabshow.com",
    text: "My podcast about the evidence for Jesus and the strange world of the Bible.",
  },
];

export default function Home() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p>Nate Hanson</p>
        <AppearanceControls />
      </header>

      <section className={styles.intro}>
        <h1 className={styles.headline}>
          I&rsquo;m a product designer, engineer, and founder.
        </h1>
        <p className={styles.lede}>
          I design software, write the code, and build companies around it. I
          also help build <TextLink href="https://buffer.com">Buffer</TextLink>.
        </p>
      </section>

      <div className={styles.work}>
        <DotStage />
        <section className={styles.projects} aria-labelledby="built">
          <h2 id="built" className={styles.label}>
            Things I&rsquo;ve built
          </h2>
          <ul className={styles.list}>
            {PROJECTS.map(({ name, shape, text, href }) => (
              <li key={name} className={styles.project} data-shape={shape}>
                <h3 className={styles.name}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.nameLink}
                  >
                    {name}
                  </a>
                </h3>
                <p className={styles.text}>{text}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={styles.section} aria-labelledby="before">
        <h2 id="before" className={styles.label}>
          Before that
        </h2>
        <p>
          I built and sold two startups, Sumry and Work Different. I wrote for{" "}
          <TextLink href="https://appleinsider.com/editor/nate+hanson">
            AppleInsider
          </TextLink>{" "}
          and produced radio in Los Angeles and Portland. I was a pastor and
          church planter in inner-city San Francisco, did nonprofit work
          there, and helped build Crazy Love Ministries with Francis Chan.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="matters">
        <h2 id="matters" className={styles.label}>
          What matters most
        </h2>
        <p>
          I&rsquo;m a dad. I think the best thing a family can have is time
          together: a close home, and a childhood that isn&rsquo;t swallowed
          by school.
        </p>
      </section>

      <section
        id="contact"
        className={styles.section}
        aria-labelledby="say-hi"
        data-shape="hi"
      >
        <h2 id="say-hi" className={styles.label}>
          Say hi
        </h2>
        <ContactForm />
        <p className={styles.elsewhere}>
          Or find me on <TextLink href={X_PROFILE_URL}>X</TextLink>.
        </p>
      </section>

      <footer className={styles.footer}>
        <span>&copy; {new Date().getFullYear()} Nate Hanson</span>
        <AmericanFlag className={styles.flag} />
      </footer>
    </main>
  );
}
