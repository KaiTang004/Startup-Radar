import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import AccountCard from "../components/AccountCard";
import AuthStatus from "../components/AuthStatus";
import { apiRequest } from "../lib/api";
import "./LoginPage.css";

export default function StartupEditorPage() {
    const { startupId } = useParams();
    const isEdit = Boolean(startupId);
    const { user, session, loading, error } = useAuth();
    const navigate = useNavigate();

    const [industries, setIndustries] = useState([]);
    const [industriesError, setIndustriesError] = useState("");
    const [startup, setStartup] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!session?.access_token) return;
        const controller = new AbortController();
        apiRequest("/industries", { token: session.access_token, signal: controller.signal })
            .then(setIndustries)
            .catch((failure) => {
                if (failure.name !== "AbortError") setIndustriesError(failure.message);
            });
        return () => controller.abort();
    }, [session?.access_token]);

    useEffect(() => {
        if (!isEdit) return;
        const controller = new AbortController();
        setLoadError("");
        setStartup(null);
        apiRequest(`/startups/${startupId}`, { signal: controller.signal })
            .then(setStartup)
            .catch((failure) => {
                if (failure.name !== "AbortError") setLoadError(failure.message);
            });
        return () => controller.abort();
    }, [isEdit, startupId]);

    if (!loading && !error && !user) return <Navigate to="/login" replace />;
    if (!loading && user && user.user_metadata?.account_type !== "founder") {
        return <Navigate to="/account" replace />;
    }

    async function submit(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const name = fields.get("name").trim();
        if (!name) {
            setMessage("Please enter a startup name.");
            return;
        }
        const payload = {
            name,
            description: fields.get("description").trim() || null,
            location: fields.get("location").trim() || null,
            funding_round: fields.get("funding_round").trim() || null,
            website: fields.get("website").trim() || null,
            industry_ids: fields.getAll("industry_ids"),
        };
        setBusy(true);
        setMessage("");
        try {
            if (isEdit) {
                await apiRequest(`/founder/startups/${startupId}`, {
                    token: session.access_token,
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
                navigate(`/startups/${startupId}`, { replace: true });
            } else {
                await apiRequest("/founder/startups", {
                    token: session.access_token,
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
                navigate(`/founders/${user.id}`, { replace: true });
            }
        } catch (failure) {
            setMessage(failure.message);
        } finally {
            setBusy(false);
        }
    }

    if (isEdit && !loadError && !startup) {
        return (
            <AccountCard title="Edit startup" description="Update your company details.">
                <p role="status">Loading...</p>
            </AccountCard>
        );
    }

    return (
        <AccountCard
            className="edit-account-card"
            title={isEdit ? "Edit startup" : "Register your startup"}
            description={isEdit ? "Update how your company appears on Startup Radar." :"Add your company so applicants can find you on Startup Radar."}
        >
            <AuthStatus />
            <p className="login-message">
                <Link to={isEdit ? `/startups/${startupId}` : `/founders/${user?.id || ""}`}>← Back</Link>
            </p>
            {industriesError && <p className="login-message" role="alert">{industriesError}</p>}
            {loadError && <p className="login-message" role="alert">{loadError}</p>}

            <form className="login-form" onSubmit={submit}>
                <fieldset disabled={loading || !!error || busy}>
                    <label htmlFor="name">Startup name</label>
                    <input id="name" name="name" maxLength={200} required defaultValue={startup?.name ?? ""} />

                    <label htmlFor="description">Description</label>
                    <textarea id="description" name="description" rows={4} maxLength={5000} placeholder="What are you building?" defaultValue = {startup?.description ?? ""}/>

                    <label htmlFor="location">Location</label>
                    <input id="location" name="location" maxLength={300} placeholder="City, Country or Remote" defaultValue={startup?.location ?? ""}/>

                    <label htmlFor="funding_round">Funding stage</label>
                    <input id="funding_round" name="funding_round" maxLength={100} placeholder="Pre-Seed, Seed, Series A..." defaultValue={startup?.funding_round ?? ""}/>

                    <label htmlFor="website">Website</label>
                    <input id="website" name="website" type="url" maxLength={500} placeholder="https://" defaultValue={startup?.website ?? ""}/>

                    <fieldset className="industry-pills">
                        <legend>Industries (optional)</legend>
                        <div className="industry-pill-list">
                            {industries.map((industry) => {
                            const selected = (startup?.startup_industry ?? []).some(
                                (row) => row.industry_id === industry.industry_id
                            );
                            return (
                                <label key={industry.industry_id} className="industry-pill">
                                <input
                                    type="checkbox"
                                    name="industry_ids"
                                    value={industry.industry_id}
                                    defaultChecked={selected}
                                />
                                <span>{industry.name}</span>
                                </label>
                            );
                            })}
                        </div>
                    </fieldset>

                    <button className="account-button account-button-primary startup-editor-submit" type="submit">
                        {busy ? isEdit ? "Saving..." : "Registering..." : isEdit ? "Save changes" : "Register startup"}
                    </button>
                </fieldset>
                {message && <p className="login-message" role="alert">{message}</p>}
            </form>
        </AccountCard>
    )
}