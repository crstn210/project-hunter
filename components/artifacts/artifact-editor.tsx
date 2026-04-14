"use client";

import { useState, useEffect } from "react";
import { updateArtifactAction, getArtifactVersionsAction } from "@/app/actions/artifacts";
import { ExportArtifactButton } from "@/components/dashboard/export-artifact-button";
import { RichTextEditor } from "./rich-text-editor";

interface ArtifactVersion {
  id: string;
  content: string;
  version: number;
  versionNote: string | null;
  createdAt: Date;
}

interface ArtifactEditorProps {
  artifact: {
    id: string;
    content: string;
    type: "COVER_LETTER" | "COLD_EMAIL";
    version: number;
  };
  jobTitle: string;
  onSaved?: (newContent: string, newVersion: number) => void;
}

export function ArtifactEditor({
  artifact,
  jobTitle,
  onSaved,
}: ArtifactEditorProps) {
  const [content, setContent] = useState(artifact.content);
  const [versionNote, setVersionNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [versions, setVersions] = useState<ArtifactVersion[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<number>(artifact.version);
  const [isLoadingVersions, setIsLoadingVersions] = useState(true);

  // Load version history on mount
  useEffect(() => {
    async function loadVersions() {
      setIsLoadingVersions(true);
      const res = await getArtifactVersionsAction(artifact.id);
      if (res.success && res.versions) {
        setVersions(res.versions);
      }
      setIsLoadingVersions(false);
    }
    loadVersions();
  }, [artifact.id]);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setSuccess(null);

    const formData = new FormData();
    formData.append("artifactId", artifact.id);
    formData.append("content", content);
    if (versionNote) formData.append("versionNote", versionNote);

    const result = await updateArtifactAction(formData);

    if (result.success && result.artifact) {
      const newVer = result.artifact.version;
      setSuccess(`Saved as version ${newVer}`);
      setVersionNote("");

      // Update local state and history list
      setSelectedVersion(newVer);
      const resVersions = await getArtifactVersionsAction(artifact.id);
      if (resVersions.success && resVersions.versions) {
        setVersions(resVersions.versions);
      }

      if (onSaved) {
        onSaved(result.artifact.content, newVer);
      }
    } else {
      setError(result.error || "Failed to save");
    }
    setIsSaving(false);
  };

  const currentActiveVersion = versions.find(v => v.version === selectedVersion) || artifact;
  const isViewingOldVersion = selectedVersion !== Math.max(...versions.map(v => v.version), artifact.version);

  const handleVersionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const ver = parseInt(e.target.value);
    setSelectedVersion(ver);
    const found = versions.find(v => v.version === ver);
    if (found) {
      setContent(found.content);
      setError(null);
      setSuccess(null);
    }
  };

  const handleReset = () => {
    setContent(currentActiveVersion.content);
    setVersionNote("");
    setError(null);
    setSuccess(null);
  };

  const artifactTypeLabel = artifact.type === "COVER_LETTER" ? "Cover Letter" : "Cold Email";

  // Strip HTML lightly for word count, because RichTextEditor generates HTML
  const plainTextContext = content.replace(/<[^>]+>/g, ' ');
  const characterCount = plainTextContext.trim().length;
  const wordCount = plainTextContext.trim().split(/\s+/).filter((word) => word.length > 0).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">
            {artifactTypeLabel} for {jobTitle}
          </h3>
          <p className="text-sm text-slate-600">
            {wordCount} words • {characterCount} characters
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isLoadingVersions && versions.length > 1 && (
            <select
              value={selectedVersion}
              onChange={handleVersionChange}
              className="px-3 py-1.5 text-sm border font-medium rounded-lg text-slate-700 bg-slate-50 border-slate-200"
            >
              {versions.map(v => (
                <option key={v.version} value={v.version}>
                  Version {v.version} {v.versionNote ? `(${v.versionNote})` : ''} - {new Date(v.createdAt).toLocaleDateString()}
                </option>
              ))}
            </select>
          )}

          {!isViewingOldVersion && (
            <button
              onClick={handleReset}
              disabled={isSaving || content === currentActiveVersion.content}
              className="px-3 py-1.5 text-sm border rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              Reset
            </button>
          )}

          <ExportArtifactButton content={content} title={`${artifactTypeLabel}_${jobTitle}`} />

          {!isViewingOldVersion ? (
            <button
              onClick={handleSave}
              disabled={isSaving || content === currentActiveVersion.content}
              className="px-4 py-1.5 text-sm bg-blue-600 font-medium text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          ) : (
            <button
              disabled
              className="px-4 py-1.5 text-sm bg-slate-200 font-medium text-slate-400 rounded-lg cursor-not-allowed"
            >
              Viewing Old Version
            </button>
          )}
        </div>
      </div>

      {!isViewingOldVersion && (
        <div>
          <label className="block text-sm font-medium mb-2 text-slate-700">
            Version note (optional)
          </label>
          <input
            type="text"
            value={versionNote}
            onChange={(e) => setVersionNote(e.target.value)}
            placeholder="e.g., Made more concise, added specific example..."
            className="w-full p-2 border rounded-lg shadow-sm"
            disabled={isSaving}
          />
        </div>
      )}

      {isViewingOldVersion && (
        <div className="p-3 bg-amber-50 text-amber-800 rounded-lg text-sm border border-amber-200">
          <strong>Read-only mode:</strong> You are viewing an older version of this artifact. To make edits, switch back to the latest version.
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-2 text-slate-700">Content</label>
        <RichTextEditor
          content={content}
          onChange={setContent}
          disabled={isSaving || isViewingOldVersion}
        />
      </div>

      <div className="flex items-center gap-4 text-sm mt-2">
        {!isViewingOldVersion && content !== currentActiveVersion.content && (
          <div className="text-amber-600 font-medium">⚠️ Unsaved changes mapped</div>
        )}
      </div>

      {error && (
        <div className="p-3 bg-red-50 text-red-700 rounded-lg">{error}</div>
      )}

      {success && (
        <div className="p-3 bg-green-50 text-green-700 rounded-lg">
          ✅ {success}
        </div>
      )}
    </div>
  );
}
