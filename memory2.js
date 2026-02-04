import fs from "fs";
import { promisify } from "util";

const readFileAsync = promisify(fs.readFile);
const writeFileAsync = promisify(fs.writeFile);

const FILE_PATH = "Episodic-memory.json";

// ------------------------
// Ensure file exists
// ------------------------
async function ensureFile() {
    if (!fs.existsSync(FILE_PATH)) {
        await writeFileAsync(FILE_PATH, JSON.stringify([], null, 2));
    }
}

// ------------------------
// Get episodic memory
// ------------------------
export const getEpisodic = async () => {
    try {
        await ensureFile();
        const data = await readFileAsync(FILE_PATH, "utf8");
        return JSON.parse(data);
    } catch (err) {
        console.error("Error reading episodic memory:", err);
        return [];
    }
};

// ------------------------
// Add episodic memory
// ------------------------
export const addEpisodic = async item => {
    try {
        const dataArr = await getEpisodic();

        dataArr.push({
            ...item,
            action: undefined,
            index: undefined,
            createdAt: Date(),
            updatedAt: Date()
        });

        await writeFileAsync(FILE_PATH, JSON.stringify(dataArr, null, 2));
    } catch (err) {
        console.error("Error adding episodic memory:", err);
    }
};

// ------------------------
// Update episodic memory
// ------------------------
export const updateEpisodic = async item => {
    try {
        const episodicMemory = await getEpisodic();

        // const index = episodicMemory.findIndex(m => m.type === item.type);

        // if (index === -1) {
        //     await addEpisodic(item);
        //     return;
        // }

        episodicMemory[item.index] = {
            ...episodicMemory[item.index],
            summary: item.summary,
            type: item.type,
            confidence: item.confidence,
            updatedAt: Date()
        };

        // ✅ WRITE BACK TO FILE (THIS WAS MISSING)
        await writeFileAsync(
            FILE_PATH,
            JSON.stringify(episodicMemory, null, 2)
        );
    } catch (err) {
        console.error("Error updating episodic memory:", err);
    }
};
