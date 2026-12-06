"use client";

import { useState, useEffect, useRef } from "react";
import { PlanSchema, hasCreateTable } from "../../lib/plan-schema";

// Supabase integration
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = (typeof window !== 'undefined' &&
  (window as any).createClient
    ? (window as any).createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null);

interface Plan {
  name: string;
  pitch: string;
  features: { title: string; priority: string; story: string; acceptance: string[] }[];
  stack: { layer: string; choice: string; why: string }[];
  api: { method: string; path: string; purpose: string }[];
  ai: {
    model_task: string;
    system_prompt: string;
    output_json_example: string;
    failure_modes: string[];
  };
  tests: { type: string; case: string }[];
  deploy: string[];
  risks: string[];
  cursor_prompt: string;
  schema_sql: string;
}

// Typewriter text component
const Typewriter = ({ text, speed = 100 }: { text: string; speed?: number }) => {
  const [display, setDisplay] = useState("");
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!text || index >= text.length) return;

    const timer = setTimeout(() => {
      setDisplay((prev) => prev + text[index]);
      setIndex(index + 1);
    }, speed);

    return () => clearTimeout(timer);
  }, [text, speed, index]);

  useEffect(() => {
    if (!text) {
      setDisplay("");
      setIndex(0);
    }
  }, [text]);

  return <h1 className="font-extrabold text-4xl md:text-5xl mb-4">{display}</h1>;
};

// Tab component
const Tab = ({ label, isActive, onSelect }: { label: string; isActive: boolean; onSelect: () => void }) => {
  return (
    <button
      className={`
        px-4 py-2 rounded-t-lg text-sm font-medium transition-colors
        ${isActive ? "bg-white text-black border-b-2 border-blue-500" : "text-gray-500 hover:text-gray-700"}
      `}
      onClick={onSelect}
    >
      {label}
    </button>
  );
};

// TabPanel component
const TabPanel = ({ value, children, controlled }: { value: string; children: React.ReactNode; controlled: boolean }) => {
  return <div>{children}</div>;
};

export default function Home() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<Plan | null>(null);
  const [activeTab, setActiveTab] = useState<keyof Plan>("name");
  const [isGenerating, setIsGenerating] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auth state
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  // Loader logic: show cursor blinking in bottom-right
  const [showLoader, setShowLoader] = useState(false);

  // Check which schema fields exist and which tabs to show
  const getVisibleTabs = (): string[] => {
    const requiredFields: string[] = [
      "name", "pitch", "features", "stack", "api", "ai", "tests", "deploy", "risks", "cursor_prompt", "schema_sql"
    ];

    if (!result) return ["name"];

    const visible: string[] = [];
    for (const field of requiredFields) {
      // Hide tab if field is undefined or empty string
      const value = (result as any)[field];
      if (value !== undefined && value !== null && value !== "") {
        visible.push(field);
      }
    }
    // Always include name and schema_sql at minimum
    if (!visible.includes("name")) visible.unshift("name");
    if (!visible.includes("schema_sql")) visible.push("schema_sql");
    return visible;
  };

  const analyze = async () => {
    if (!text.trim() || isGenerating) return;

    setIsGenerating(true);
    setShowLoader(true);
    setResult(null); // Reset state
    setActiveTab("name"); // Reset to first tab

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text }),
      });

      const data = await res.json();

      // Validate against PlanSchema
      const parsed = PlanSchema.safeParse(data);
      if (!parsed.success) {
        setResult(null);
        alert("Invalid plan generated. Please try again.");
        return;
      }

      setResult(parsed.data);
    } catch (error) {
      console.error("Error:", error);
      setResult(null);
    } finally {
      setIsGenerating(false);
      // Hide loader after a brief delay
      setTimeout(() => setShowLoader(false), 2000);
    }
  };

  // Handle Shift+Enter to add newline
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && e.shiftKey) {
      setText((prev) => prev + "\n");
      textareaRef.current?.focus();
      e.preventDefault();
    }
  };

  // Supabase Auth handler
  const handleLogin = async () => {
    if (!supabase) return;

    if (isLoggedIn) {
      // Logout
      await supabase.auth.signOut();
      setIsLoggedIn(false);
      setUserEmail(null);
    } else {
      // Login with magic link
      const { error } = await supabase.auth.signInWithOtp({
        email: "",  // Will prompt user
      });
      if (error) {
        alert("Error sending login link: " + error.message);
      }
    }
  };

  const visibleTabs = getVisibleTabs();

  // Compute markdown from plan result
  const markdown = result ? Object.entries(result)
    .map(([key, value]) => {
      if (key === "features") {
        return `## Features\n${value.map((f: any) => `- **${f.title}** (Priority: ${f.priority})\n  Story: ${f.story}\n  Acceptance: ${f.acceptance.join(", ")}`).join("\n")}`;
      }
      if (key === "stack") {
        return `## Tech Stack\n${value.map((s: any) => `- **${s.layer}**: ${s.choice} - ${s.why}`).join("\n")}`;
      }
      if (key === "api") {
        return `## API Endpoints\n${value.map((a: any) => `- **${a.method.toUpperCase()}** ${a.path} - ${a.purpose}`).join("\n")}`;
      }
      if (key === "ai") {
        return `## AI Configuration\n- **Task**: ${value.model_task}\n- **System Prompt**: ${value.system_prompt}\n- **Output JSON Example**: ${value.output_json_example}\n- **Failure Modes**: ${value.failure_modes.join(", ")}`;
      }
      if (key === "tests") {
        return `## Tests\n${value.map((t: any) => `- **${t.type}**: ${t.case}`).join("\n")}`;
      }
      if (key === "deploy") {
        return `## Deploy Steps\n${value.map((d: any) => `- ${d}`).join("\n")}`;
      }
      if (key === "risks") {
        return `## Risks\n${value.map((r: any) => `- ${r}`).join("\n")}`;
      }
      return `## ${key.replace(/_/g, " ")}\n${value}`;
    })
    .join("\n\n")
  : "";

  return (
    <div className="min-h-screen bg-white text-black p-8">
      {/* Typewriter Hero Section */}
      <div className="mb-12">
        <Typewriter text="SpecForge" speed={150} />
        <p className="text-lg text-gray-600 mt-4 max-w-xl">
          Turn your product ideas into structured build plans with AI
        </p>
      </div>

      {/* Supabase Auth Toolbar */}
      {typeof window !== "undefined" && (
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <button
              id="login-btn"
              className="btn-primary px-4 py-2 rounded"
              onClick={handleLogin}
            >
              {!isLoggedIn ? "Login" : "Logout"}
            </button>
            {isLoggedIn && (
              <span className="text-sm text-gray-600">
                Welcome, {userEmail || "User"}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Textarea Area */}
      <div className="glass-textarea rounded-xl p-6 mb-8 shadow-lg">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe your product idea..."
          className="w-full h-[200px] p-4 font-caveat text-black resize-none focus outline-none"
          rows={4}
          disabled={isGenerating}
        />
        <div className="absolute bottom-3 right-3 text-xs text-gray-400">
          {showLoader && <span className="animate-blink">⏳ Generating...</span>}
        </div>
      </div>

      {/* Generate Button */}
      <div className="mb-8">
        <button
          className="btn-primary w-full"
          onClick={analyze}
          disabled={!text.trim() || isGenerating}
        >
          {isGenerating ? "Generating..." : "Generate Build Plan"}
        </button>
      </div>

      {/* Results Panel */}
      {result && (
        <div className="border-t pt-8">
          <h2 className="font-bold text-2xl mb-6">Build Plan Results</h2>

          {/* Tabbed Navigation */}
          <div className="mb-6 border-b border-gray-200">
            {visibleTabs.map((tab) => (
              <Tab
                key={tab}
                label={tab.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                isActive={activeTab === tab}
                onSelect={() => setActiveTab(tab as keyof Plan)}
              />
            ))}
          </div>

          {/* Tab Content */}
          <div className="space-6">
            {/* Name Tab */}
            {visibleTabs.includes("name") && (
              <div>
                <h3>Product Name</h3>
                <p className="font-semibold">{result.name}</p>
              </div>
            )}

            {/* Pitch Tab */}
            {visibleTabs.includes("pitch") && (
              <div>
                <h3>Pitch</h3>
                <p>{result.pitch}</p>
              </div>
            )}

            {/* Features Tab */}
            {visibleTabs.includes("features") && (
              <div>
                <h3>Features ({result.features.length})</h3>
                <ul>
                  {result.features.map((f, i) => (
                    <li key={i}>
                      <strong>{f.title}</strong> ({f.story})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Stack Tab */}
            {visibleTabs.includes("stack") && (
              <div>
                <h3>Tech Stack</h3>
                <p>{result.stack.map((s) => `${s.layer}: ${s.choice} - ${s.why}`).join(". ")}</p>
              </div>
            )}

            {/* API Tab */}
            {visibleTabs.includes("api") && (
              <div>
                <h3>API Endpoints</h3>
                <pre className="text-sm mt-2">{JSON.stringify(result.api, null, 2)}</pre>
              </div>
            )}

            {/* AI Tab */}
            {visibleTabs.includes("ai") && (
              <div>
                <h3>AI Task</h3>
                <p>{result.ai.model_task}</p>
              </div>
            )}

            {/* Tests Tab */}
            {visibleTabs.includes("tests") && (
              <div>
                <h3>Tests ({result.tests.length})</h3>
                <ul>
                  {result.tests.map((t) => (
                    <li key={t.case}>
                      <strong>{t.type}</strong>: {t.case}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Deploy Tab */}
            {visibleTabs.includes("deploy") && (
              <div>
                <h3>Deploy Steps</h3>
                <ul>
                  {result.deploy.map((d) => <li key={d}>{d}</li>)}
                </ul>
              </div>
            )}

            {/* Risks Tab */}
            {visibleTabs.includes("risks") && (
              <div>
                <h3>Risks</h3>
                <ul>
                  {result.risks.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            )}

            {/* Cursor Prompt Tab */}
            {visibleTabs.includes("cursor_prompt") && (
              <div>
                <h3>Cursor Prompt</h3>
                <p>{result.cursor_prompt}</p>
              </div>
            )}

            {/* Schema SQL Tab */}
            {visibleTabs.includes("schema_sql") && (
              <div>
                <h3>Schema SQL</h3>
                <pre className="text-sm mt-2 break-all">{result.schema_sql}</pre>
                <button
                  className="mt-2 copy-button bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600"
                  onClick={() => navigator.clipboard.writeText(result.schema_sql)}
                >
                  Copy
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Copy Prompt Button (always visible when result exists) */}
      {result && (
        <button
          className="mt-4 btn-primary w-full"
          onClick={() => navigator.clipboard.writeText(text)}
        >
          Copy Prompt
        </button>
      )}
    </div>
  );
}