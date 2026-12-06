"use client";

import { useState } from "react";
import { api } from "@/lib/api";

/**
 * Post-meal 1–5 star prompt. Every guest is offered the public review link (Google does not allow
 * asking only happy guests); a low rating also opens a private note to the manager.
 */
export function GuestReview({ path, reviewUrl }: { path: string; reviewUrl?: string | null }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"" | "sending" | "sent" | "error">("");

  async function send(stars: number, note?: string) {
    setState("sending");
    try {
      await api(`${path}/feedback`, { method: "POST", json: { rating: stars, comment: note || undefined }, signal: AbortSignal.timeout(8000) });
      setState("sent");
    } catch (error) {
      setState(error instanceof Error && /already/.test(error.message) ? "sent" : "error");
    }
  }

  function pick(stars: number) {
    setRating(stars);
    if (stars >= 4) void send(stars);
  }

  return (
    <section aria-labelledby="review-heading" className="card mx-auto mt-8 max-w-sm p-5 text-left">
      <h2 id="review-heading" className="font-semibold">How was your visit?</h2>
      <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((stars) => (
          <button key={stars} type="button" role="radio" aria-checked={rating === stars} aria-label={`${stars} star${stars === 1 ? "" : "s"}`}
            disabled={state === "sent" || state === "sending"} onClick={() => pick(stars)}
            className={`min-h-11 min-w-11 text-3xl leading-none ${stars <= rating ? "text-[var(--chili)]" : "text-[var(--rule)]"}`}>★</button>
        ))}
      </div>
      {rating > 0 && rating <= 3 && state !== "sent" ? (
        <form className="mt-3 space-y-2" onSubmit={(event) => { event.preventDefault(); void send(rating, comment.trim()); }}>
          <label className="block text-sm">Sorry about that. What could we do better? <span className="text-[var(--ink-soft)]">(goes to the manager)</span>
            <textarea className="field mt-1" rows={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
          </label>
          <button className="btn btn-ink" disabled={state === "sending"}>Send to the manager</button>
        </form>
      ) : null}
      {state === "sent" ? <p role="status" className="mt-2 text-sm">Thank you for the feedback.</p> : null}
      {state === "error" ? <p role="alert" className="mt-2 text-sm text-[var(--chili-dark)]">Couldn&rsquo;t send that. Please tell a team member.</p> : null}
      {reviewUrl && rating > 0 ? (
        <a className={`mt-3 inline-block text-sm font-semibold underline ${rating >= 4 ? "btn btn-ink no-underline" : ""}`}
          href={reviewUrl} target="_blank" rel="noopener noreferrer">Review us on Google</a>
      ) : null}
    </section>
  );
}
