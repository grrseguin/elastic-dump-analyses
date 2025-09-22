import pandas as pd
import json
import gc
from typing import Iterator, Dict, Any
from itertools import islice

file_path = 'data/yanport-study-dump-20250601-to-20250615.json'

def flatten_json(y: Dict) -> Dict[str, Any]:
    out = {}

    def flatten(x: Any, name: str = '') -> None:
        if isinstance(x, dict):
            for a in x:
                flatten(x[a], f"{name}{a}_")
        elif isinstance(x, list):
            for i, a in enumerate(x):
                flatten(a, f"{name}{str(i)}_")
        else:
            out[name[:-1]] = x

    flatten(y)
    return out

def process_json_file(file_path: str, chunk_size: int = 1000) -> Iterator[Dict]:
    """Process JSON file in chunks using a generator"""
    with open(file_path, 'r', encoding='utf-8') as f:
        while True:
            chunk = list(islice(f, chunk_size))
            if not chunk:
                break

            for line in chunk:
                try:
                    doc = json.loads(line.strip())
                    yield flatten_json(doc)
                except json.JSONDecodeError:
                    continue

            gc.collect()

def process_data_in_chunks(file_path: str, chunk_size: int = 1000) -> pd.DataFrame:
    """Process all data and return a complete DataFrame"""
    all_chunks = []
    total_records = 0
    generator = process_json_file(file_path, chunk_size)

    print("Processing data in chunks...")

    while True:
        chunk = []
        try:
            # Process current chunk
            for _ in range(chunk_size):
                chunk.append(next(generator))
        except StopIteration:
            if chunk:  # Add the last partial chunk if it exists
                df_chunk = pd.DataFrame(chunk)
                all_chunks.append(df_chunk)
                total_records += len(chunk)
                print(f"Processed final chunk: {len(chunk)} records")
            break

        if chunk:
            df_chunk = pd.DataFrame(chunk)
            all_chunks.append(df_chunk)
            total_records += len(chunk)
            print(f"Processed chunk: {len(chunk)} records (Total: {total_records})")

        # Force garbage collection after each chunk
        gc.collect()

    if not all_chunks:
        print("No data found in file")
        return pd.DataFrame()

    print(f"\nCombining all chunks into final DataFrame...")
    final_df = pd.concat(all_chunks, ignore_index=True)

    # Clean up to free memory
    del all_chunks
    gc.collect()

    print(f"\nFinal DataFrame shape: {final_df.shape}")
    print("\nDataFrame Info:")
    print(final_df.info())
    print("\nFirst few rows:")
    print(final_df.head())

    return final_df

if __name__ == "__main__":
    df = process_data_in_chunks(file_path)
    print("\nData loading complete. DataFrame is ready for analysis.")
