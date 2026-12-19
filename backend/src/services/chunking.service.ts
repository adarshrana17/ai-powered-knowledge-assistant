interface chunkOptions {
    chunkSize?: number,
    overlap?: number
}

export function chunkText(text: string, options: chunkOptions): string[] {
    const { chunkSize = 120, overlap = 20 } = options;

    if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
        throw new Error("Invalid chunk size or overlap");
    }

    const words = text.trim().split(/\s+/);

    if (!text.trim()) {
        return [];
    }

    const chunks: string[] = [];


    for (let start = 0; start < words.length; start += chunkSize - overlap) {
        const chunkWords = words.slice(start, start + chunkSize);

        chunks.push(chunkWords.join(" "));
    }

    return chunks;
}