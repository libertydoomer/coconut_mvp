const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

async function listModels() {
    if (!apiKey) {
        console.error("No API key found in GOOGLE_GENERATIVE_AI_API_KEY");
        return;
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.error) {
            console.error("Error listing models:", data.error);
        } else {
            console.log("Available Models:");
            const models = data.models || [];
            const flashModels = models.filter(m => m.name.includes('flash') || m.name.includes('gemini'));
            flashModels.forEach(m => {
                console.log(`- ${m.name}`);
                console.log(`  Supported methods: ${m.supportedGenerationMethods?.join(', ')}`);
            });
        }
    } catch (error) {
        console.error("Network error:", error);
    }
}

listModels();
