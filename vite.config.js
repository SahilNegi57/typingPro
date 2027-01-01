import { fileURLToPath } from "node:url";
import { viteSingleFile } from "vite-plugin-singlefile";

// The inline PDF worker contains binary tables in a JS string. Represent
// their control bytes with JS escapes before embedding the bundle in HTML.
const inlineWorkerEscapes = {
    name: 'inline-worker-escapes',
    generateBundle: {
        order: 'pre',
        handler(_, bundle) {
            for (const chunk of Object.values(bundle)) {
                if (chunk.type !== 'chunk' ||
                    !chunk.moduleIds.some(id => id.includes('pdf.worker.ts?worker'))) continue;
                chunk.code = chunk.code.replace(/[\x00-\x08\x0b\x0e-\x1f\x7f-\x9f]/g,
                    c => '\\x' + c.charCodeAt(0).toString(16).padStart(2,'0'));
            }
        },
    },
};

// Fail the public build if a future import bypasses the Study entry point.
const publicIsolation = {
    name: 'public-study-isolation',
    moduleParsed({ id }) {
        if (/\/(src\/study|node_modules\/(pdfjs-dist|fflate))\//.test(id.replaceAll('\\', '/')))
            this.error('Study dependency in public build: ' + id);
    },
};

export default function config({ command, mode }) {
    const internal = mode === 'study';
    const studyEnabled = command === 'serve' || internal;
    const entry = studyEnabled ? './src/study/StudyMode.tsx' : './src/StudyPreview.tsx';
    return {
        define: { __STUDY_ENABLED__: studyEnabled },
        resolve: { alias: { '#study-mode': fileURLToPath(new URL(entry, import.meta.url)) } },
        // Avoid a dev-server reload on the first PDF upload.
        optimizeDeps: command === 'serve' ? {
            include: ['react/jsx-dev-runtime', 'pdfjs-dist/build/pdf.worker.min.mjs'],
        } : undefined,
        plugins: [studyEnabled ? inlineWorkerEscapes : publicIsolation, viteSingleFile()],
        build: { outDir: internal ? 'dist-study' : 'dist' },
        base: '/typingPro/',
    };
}
