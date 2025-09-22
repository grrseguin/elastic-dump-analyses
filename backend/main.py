from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import json
import os
from typing import List, Dict, Any, Set
from jsonpath_ng import parse

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "yanport-study-dump.json"

app = FastAPI(title="Data Columns API")

# Allow local React dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, restrict this
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _iter_json_lines(file_path: Path):
    with file_path.open("r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                yield json.loads(line)
            except json.JSONDecodeError:
                # Skip malformed lines rather than failing the entire request
                continue


def extract_all_properties(data: Dict[str, Any], prefix: str = '') -> Set[str]:
    """
    Recursively extract all properties from a nested JSON structure.
    Returns a set of property paths.
    """
    properties = set()

    if isinstance(data, dict):
        for key, value in data.items():
            # Add the current property
            prop_path = f"{prefix}.{key}" if prefix else key
            properties.add(prop_path)

            # Recursively process nested properties
            if isinstance(value, (dict, list)):
                properties.update(extract_all_properties(value, prop_path))

    elif isinstance(data, list) and data:  # Only process non-empty lists
        # For array properties, we only want to process the first item
        # and use a generic array notation without specific indices
        first_item = data[0]
        if isinstance(first_item, dict):
            # For objects in arrays, add a generic array notation
            item_prefix = f"{prefix}[]" if prefix else "[]"
            properties.add(item_prefix)
            properties.update(extract_all_properties(first_item, item_prefix))
        elif isinstance(first_item, list):
            # For nested arrays
            item_prefix = f"{prefix}[]" if prefix else "[]"
            properties.add(item_prefix)
            properties.update(extract_all_properties(first_item, item_prefix))
        else:
            # For primitive values in arrays
            properties.add(f"{prefix}[]" if prefix else "[]")

    return properties


@app.get("/columns", response_model=List[str])
async def get_columns():
    """
    Return the list of columns from the JSON file.

    Parameters:
    - returns all nested properties with dot notation paths
    """
    if not DATA_PATH.exists():
        raise HTTPException(status_code=404, detail=f"Data file not found: {DATA_PATH}")

    try:
        for obj in _iter_json_lines(DATA_PATH):
            if isinstance(obj, dict):
                # Extract all properties recursively
                all_properties = extract_all_properties(obj)
                return sorted(list(all_properties))
            break
        return []
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")


@app.get("/")
async def root():
    return {"status": "ok", "endpoints": ["/columns"]}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
