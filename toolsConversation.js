import toolsDeclaration from "./toolsDeclaration.js";

// Small helper that fixes casing recursively
function fixTypeCasing(schema) {
    if (!schema || typeof schema !== "object") return schema;

    const copy = JSON.parse(JSON.stringify(schema));

    function walk(node) {
        if (node?.type && typeof node.type === "string") {
            node.type = node.type.toLowerCase();
        }
        if (node?.properties) {
            Object.values(node.properties).forEach(walk);
        }
        if (node?.items) {
            walk(node.items);
        }
        if (Array.isArray(node?.anyOf)) node.anyOf.forEach(walk);
        if (Array.isArray(node?.allOf)) node.allOf.forEach(walk);
        if (Array.isArray(node?.oneOf)) node.oneOf.forEach(walk);
    }

    walk(copy);
    return copy;
}

// Then use it in your converter:
const openAITools = () => {
    return toolsDeclaration.map(tool => ({
        type: "function",
        function: {
            name: tool.name,
            description: tool.description,
            parameters: fixTypeCasing(tool.parameters)
        }
    }));
};
console.log(JSON.stringify(openAITools, null, 2));

export default openAITools;
