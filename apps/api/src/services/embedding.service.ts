
import { pipeline } from "@huggingface/transformers";

// Load the local embedding model once and reuse it.
const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";

let embeddingPipeline: Promise<any> | null = null;

const getEmbeddingPipeline = () => {
  if (!embeddingPipeline) {
    embeddingPipeline = pipeline(
      "feature-extraction",
      EMBEDDING_MODEL
    );
  }

  return embeddingPipeline;
};

export const generateEmbeddings = async (
  texts: string[]
): Promise<number[][]> => {
  if (texts.length === 0) {
    return [];
  }

  if (texts.some((text) => !text.trim())) {
    throw new Error("Cannot generate embeddings for empty text.");
  }

  const extractor = await getEmbeddingPipeline();

  const response = await extractor(texts, {
    pooling: "mean",
    normalize: true,
  });

  return response.tolist() as number[][];
};
