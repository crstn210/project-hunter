"use client";

import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ExportArtifactButtonProps {
    content: string;
    title: string;
}

export function ExportArtifactButton({ content, title }: ExportArtifactButtonProps) {

    const handleExportTxt = () => {
        // Strip HTML if it comes from the Rich Text Editor
        const plainText = content.replace(/<[^>]+>/g, '\n').replace(/\n+/g, '\n');
        const blob = new Blob([plainText], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${title.replace(/\s+/g, '_')}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleExportMd = () => {
        // Basic Markdown export (TipTap HTML to Markdown is complex, so we'll just save the raw HTML/Text as .md for now
        // A better approach would be to parse the HTML, but since the LLM outputs markdown originally:
        const blob = new Blob([content], { type: "text/markdown" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${title.replace(/\s+/g, '_')}.md`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleExportPdf = async () => {
        const plainText = content.replace(/<[^>]+>/g, '\n').replace(/\n+/g, '\n');
        const doc = new jsPDF();
        const splitText = doc.splitTextToSize(plainText, 180);
        doc.text(splitText, 15, 15);
        doc.save(`${title.replace(/\s+/g, '_')}.pdf`);
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                    <Download className="h-4 w-4 mr-2" />
                    Export
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExportTxt}>
                    Export as .TXT
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportMd}>
                    Export as .MD
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportPdf}>
                    Export as .PDF
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
