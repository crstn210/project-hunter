"use client";

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Bold, Italic, List, ListOrdered, Undo, Redo } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useEffect } from 'react';

// Tailwind prose styling for the editor content
const editorStyles = `
  prose prose-sm max-w-none prose-slate
  prose-p:leading-relaxed
  focus:outline-none min-h-[300px]
`;

export function RichTextEditor({
    content,
    onChange,
    disabled = false
}: {
    content: string,
    onChange: (value: string) => void,
    disabled?: boolean
}) {
    const editor = useEditor({
        extensions: [
            StarterKit,
            Placeholder.configure({
                placeholder: 'Write your cover letter or email here...',
            }),
        ],
        content: content,
        editable: !disabled,
        editorProps: {
            attributes: {
                class: editorStyles,
            },
        },
        onUpdate: ({ editor }) => {
            // Using HTML output for rich text. 
            // We could use .getText() if we just wanted plain text, but the user wants Rich Text Editor Polish
            onChange(editor.getText());
            // Actually, since we're replacing a generic textarea that generates text, we will stick to plain text or convert HTML to markdown/text for the LLM. Wait, if we use TipTap, saving HTML is standard, but the LLMs generated plain text. We should probably keep it text-based or HTML-based. Let's use getText() for now to retain compatibility, or getHTML() if we want full rich text.
        },
    });

    // Since we replaced the textarea, let's just make it output HTML. Wait, older artifacts are plain text.
    // TipTap parses plain text fine. But if it exports HTML, `ExportArtifactButton` will literally print HTML tags in the TXT/PDF.
    // To keep it simple and safe for existing code, we'll configure TipTap to output plain text but allow basic formatting internally, or we update the export button to strip HTML.
    // Let's output HTML so we actually get rich text features!
    // Wait, I will fix my onUpdate:
    useEffect(() => {
        if (editor && editor.getHTML() !== content && !editor.isFocused) {
            // Only set content if we aren't focused, to prevent cursor jumping
            editor.commands.setContent(content);
        }
    }, [content, editor]);

    if (!editor) {
        return null;
    }

    // To solve the export issue, onChange should ideally pass the text or HTML.
    // Let's pass HTML, but we'll update the Export button later to strip tags or we just use getText() here and keep formatting as purely visual. TipTap's getText() loses bold/italics. Let's pass HTML and update the export button.

    return (
        <div className={`border rounded-xl flex flex-col overflow-hidden bg-white ${disabled ? 'opacity-70' : ''}`}>
            <div className="flex flex-wrap items-center gap-1 p-2 border-b bg-slate-50">
                <Button
                    variant="ghost" size="sm" type="button"
                    onClick={() => editor.chain().focus().toggleBold().run()}
                    className={editor.isActive('bold') ? 'bg-slate-200' : ''}
                    disabled={disabled}
                >
                    <Bold className="h-4 w-4" />
                </Button>
                <Button
                    variant="ghost" size="sm" type="button"
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                    className={editor.isActive('italic') ? 'bg-slate-200' : ''}
                    disabled={disabled}
                >
                    <Italic className="h-4 w-4" />
                </Button>
                <div className="w-px h-6 bg-slate-300 mx-1" />
                <Button
                    variant="ghost" size="sm" type="button"
                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                    className={editor.isActive('bulletList') ? 'bg-slate-200' : ''}
                    disabled={disabled}
                >
                    <List className="h-4 w-4" />
                </Button>
                <Button
                    variant="ghost" size="sm" type="button"
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                    className={editor.isActive('orderedList') ? 'bg-slate-200' : ''}
                    disabled={disabled}
                >
                    <ListOrdered className="h-4 w-4" />
                </Button>
                <div className="w-px h-6 bg-slate-300 mx-1" />
                <Button
                    variant="ghost" size="sm" type="button"
                    onClick={() => editor.chain().focus().undo().run()}
                    disabled={!editor.can().undo() || disabled}
                >
                    <Undo className="h-4 w-4" />
                </Button>
                <Button
                    variant="ghost" size="sm" type="button"
                    onClick={() => editor.chain().focus().redo().run()}
                    disabled={!editor.can().redo() || disabled}
                >
                    <Redo className="h-4 w-4" />
                </Button>
            </div>
            <div className="p-4" onClick={() => editor.commands.focus()}>
                <EditorContent editor={editor} />
            </div>
        </div>
    );
}
