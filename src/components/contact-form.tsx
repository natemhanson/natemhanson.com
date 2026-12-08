"use client";

import { FormEvent, useState, useTransition } from "react";
import styles from "./contact-form.module.css";

type FormState = {
  error: string | null;
  success: string | null;
};

const initialState: FormState = {
  error: null,
  success: null,
};

export function ContactForm() {
  const accessKey = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY;
  const [state, setState] = useState<FormState>(initialState);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    setState(initialState);

    if (!accessKey) {
      setState({
        error:
          "Form is not configured yet. Add NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY in Vercel or use X instead.",
        success: null,
      });
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          body: JSON.stringify({
            access_key: accessKey,
            name: formData.get("name"),
            email: formData.get("email"),
            message: formData.get("message"),
            subject: "New message from natemhanson.com",
            from_name: "natemhanson.com",
            replyto: formData.get("email"),
            botcheck: formData.get("botcheck"),
          }),
          headers: {
            "Content-Type": "application/json",
          },
        });

        const result = (await response.json()) as {
          success?: boolean;
          message?: string;
        };

        if (!response.ok || !result.success) {
          setState({
            error: result.message ?? "That didn’t send. Try again, or find me on X.",
            success: null,
          });
          return;
        }

        form.reset();
        setState({
          error: null,
          success: "Sent. Thanks for writing.",
        });
      } catch {
        setState({
          error: "That didn’t send. Check your connection and try again.",
          success: null,
        });
      }
    });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <p className={styles.sentence}>
        Hi Nate, I&rsquo;m{" "}
        <input
          name="name"
          type="text"
          aria-label="Your name"
          placeholder="your name"
          autoComplete="name"
          required
        />
        . Write me back at{" "}
        <input
          name="email"
          type="email"
          aria-label="Your email"
          placeholder="your email"
          autoComplete="email"
          required
        />
        .
      </p>
      <textarea
        name="message"
        aria-label="Your message"
        placeholder="What&rsquo;s on your mind?"
        rows={2}
        required
      />

      <input className={styles.botcheck} name="botcheck" type="checkbox" tabIndex={-1} autoComplete="off" />

      <button type="submit" disabled={isPending}>
        {isPending ? "Sending" : "Send"}
      </button>
      <p className={styles.status} role="status">
        {state.error ? <span className={styles.error}>{state.error}</span> : state.success}
      </p>
    </form>
  );
}
