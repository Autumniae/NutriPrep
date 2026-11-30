import { useEffect } from "react";
import { buildPlannerRecipes, savePlannerRecipes } from "./plannerRecipes";

const KEYS = ["favoriteRecipes", "customRecipes", "mealPlan"] as const;

// the three saved things, as one JSON text
function snapshot(): string {
    const data: Record<string, unknown> = {};
    for (const k of KEYS) {
        const empty = k === "mealPlan" ? {} : [];
        try {
            data[k] = JSON.parse(localStorage.getItem(k) ?? "null") ?? empty;
        } catch {
            data[k] = empty;
        }
    }
    return JSON.stringify(data, null, 2);
}

// copy the file's contents into localStorage (throws if the JSON is broken)
function applyToStorage(text: string) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("data.json must be an object");
    }
    for (const k of KEYS) {
        if (k in parsed) localStorage.setItem(k, JSON.stringify(parsed[k]));
    }
    const favs = Array.isArray(parsed.favoriteRecipes) ? parsed.favoriteRecipes : [];
    const mine = Array.isArray(parsed.customRecipes) ? parsed.customRecipes : [];
    savePlannerRecipes(buildPlannerRecipes(favs, mine));
}

let lastWritten = ""; // only write when something changed

async function pushToFile() {
    const text = snapshot();
    if (text === lastWritten) return;
    const res = await fetch("/api/data", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: text,
    });
    if (res.ok) lastWritten = text;
}

export default function DataFileButton() {
    useEffect(() => {
        let timer: number | undefined;
        let cancelled = false;

        (async () => {
            try {
                // on page open: the file wins if it has content
                const res = await fetch("/api/data");
                const text = res.ok ? await res.text() : "";
                if (text.trim()) {
                    const before = snapshot();
                    applyToStorage(text);
                    if (snapshot() !== before) {
                        window.location.reload(); // pages re-read the new data
                        return;
                    }
                    lastWritten = snapshot();
                } else {
                    await pushToFile(); // file empty: fill it from the app
                }
            } catch (err) {
                // broken JSON or no dev server: do NOT start saving, so nothing gets overwritten
                console.error("data.json load failed", err);
                return;
            }
            if (cancelled) return;
            timer = window.setInterval(() => pushToFile().catch(console.error), 2000);
        })();

        return () => {
            cancelled = true;
            if (timer) clearInterval(timer);
        };
    }, []);

    return null; // draws nothing, so there is no button
}