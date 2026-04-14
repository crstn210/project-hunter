import fs from 'fs';
import PDFDocument from 'pdfkit';

const doc = new PDFDocument();
const outPath = 'tests/fixtures/valid-cv.pdf';

fs.mkdirSync('tests/fixtures', { recursive: true });

doc.pipe(fs.createWriteStream(outPath));

// Needs 50+ words
const text = `
John Doe
test@example.com

SKILLS
React, Node.js, TypeScript, Next.js, Playwright, Tailwind CSS.

EXPERIENCE
Software Engineer - Tech Corp (2020 - Present)
- Developed an incredible application using React and Next.js.
- Implemented robust end to end testing with Playwright to ensure zero regressions.
- Managed a team of 5 junior developers and provided code reviews.
- Scaled the application infrastructure to handle millions of active users worldwide.

EDUCATION
University of Computer Science - Bachelor of Science (2016 - 2020)
- Graduated with honors.
- Completed several advanced courses in distributed systems and AI.
`;

doc.fontSize(12).text(text, 50, 50);

doc.end();
console.log('Created valid-cv.pdf');
