"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { updateProfileCvAction } from "@/app/actions/profile";
import { toast } from "sonner";

export function CvUploadPanel() {
    const [state, setState] = useState<"idle" | "parsing" | "success" | "error">("idle");
    const [errorMsg, setErrorMsg] = useState("");

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        const droppedFile = acceptedFiles[0];
        if (!droppedFile) return;

        setState("parsing");
        setErrorMsg("");

        const formData = new FormData();
        formData.append("cv", droppedFile);

        const res = await updateProfileCvAction(formData);

        if (!res.success) {
            setErrorMsg(res.error || "Failed to parse CV");
            setState("error");
            toast.error(res.error || "Failed to parse CV");
            return;
        }

        setState("success");
        toast.success("CV uploaded and profile updated!");

        // Reset to idle after 3 seconds
        setTimeout(() => setState("idle"), 3000);
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            "application/pdf": [".pdf"],
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
            "application/msword": [".doc"],
        },
        maxFiles: 1,
        maxSize: 5 * 1024 * 1024,
        disabled: state === "parsing" || state === "success",
    });

    return (
        <div
            {...getRootProps()}
            className={`
                relative px-6 py-8 rounded-xl border-2 border-dashed transition-all duration-300 ease-in-out cursor-pointer
                ${isDragActive ? "border-violet-500 bg-violet-500/5 shadow-[0_0_30px_rgba(139,92,246,0.15)]" : "border-slate-800 bg-slate-900/50 hover:bg-slate-800/50 hover:border-slate-700"}
                ${state === "success" ? "border-emerald-500/50 bg-emerald-500/5" : ""}
                ${state === "error" ? "border-red-500/50 bg-red-500/5" : ""}
                ${state === "parsing" ? "opacity-75 cursor-not-allowed" : ""}
            `}
        >
            <input {...getInputProps()} />

            <div className="flex flex-col items-center justify-center text-center space-y-4">
                <div className={`p-4 rounded-full transition-colors duration-300
                    ${isDragActive ? "bg-violet-500/20 text-violet-400" : "bg-slate-800 text-slate-400"}
                    ${state === "success" ? "bg-emerald-500/20 text-emerald-400" : ""}
                    ${state === "error" ? "bg-red-500/20 text-red-500" : ""}
                `}>
                    {state === "idle" && <UploadCloud className="w-8 h-8" />}
                    {state === "parsing" && <Loader2 className="w-8 h-8 animate-spin text-violet-500" />}
                    {state === "success" && <CheckCircle2 className="w-8 h-8" />}
                    {state === "error" && <AlertCircle className="w-8 h-8" />}
                </div>

                <div className="space-y-1">
                    {state === "idle" && (
                        <>
                            <h3 className="font-semibold text-slate-200">
                                {isDragActive ? "Drop your CV here" : "Upload your CV"}
                            </h3>
                            <p className="text-sm text-slate-400">
                                PDF or Word • Max 5MB
                            </p>
                        </>
                    )}
                    {state === "parsing" && (
                        <>
                            <h3 className="font-semibold text-slate-200">Extracting your profile...</h3>
                            <p className="text-sm text-slate-400">Our AI is reading your skills and experience.</p>
                        </>
                    )}
                    {state === "success" && (
                        <>
                            <h3 className="font-semibold text-emerald-400">Profile Updated!</h3>
                            <p className="text-sm text-slate-400">Your match scores will update shortly.</p>
                        </>
                    )}
                    {state === "error" && (
                        <>
                            <h3 className="font-semibold text-red-500">Upload Failed</h3>
                            <p className="text-sm text-slate-400">Click to try again</p>
                            {errorMsg && <p className="text-xs text-red-400 mt-2 max-w-xs">{errorMsg}</p>}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
