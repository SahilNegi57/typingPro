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

export default {
    plugins: [inlineWorkerEscapes, viteSingleFile()],
    base: '/typingPro/',
};