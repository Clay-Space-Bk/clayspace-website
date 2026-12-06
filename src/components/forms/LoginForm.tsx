"use client";
import SignInChoices from "@/components/clayspace/SignInChoices";

/* The /login and /register pages. The site has no accounts of its own, so
   both show where each kind of account lives (see SignInChoices). */

const LoginForm = ({ mode = "signin" }: { mode?: "signin" | "signup" }) => (
    <div
        className="cs-login-panel"
        style={{
            minHeight: "100vh", background: "var(--cs-cream)", color: "var(--cs-oxblood)",
            boxShadow: "-18px 0 60px var(--cs-shadow-a16)", padding: "140px 40px 60px",
        }}
    >
        <h1 style={{ margin: "0 0 8px", fontSize: "var(--cs-size-4xl)", fontWeight: "var(--cs-weight-bold)", letterSpacing: "-.02em" }}>
            {mode === "signup" ? "Create an account" : "Sign in"}
        </h1>
        <p style={{ margin: "0 0 28px", fontSize: "var(--cs-size-md)", color: "color-mix(in srgb, var(--cs-oxblood) 62%, transparent)", lineHeight: 1.55 }}>
            {mode === "signup"
                ? "Students and families get an account the first time they book a class or camp on Sawyer. Members and outside-firing customers are set up by the studio."
                : "Where’s your account? Pick the one that fits."}
        </p>
        <SignInChoices />
        <style dangerouslySetInnerHTML={{
            __html:
                ".cs-login-panel{width:min(94vw,480px);box-sizing:border-box}" +
                ".cs-login-panel .clay-auth-submit:hover{background:var(--cs-orange) !important}" +
                "@media(max-width:600px){.cs-login-panel{width:100% !important;padding:120px 24px 48px !important}}",
        }} />
    </div>
);

export default LoginForm;
