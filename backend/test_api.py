import requests
import json

def test_columns_endpoint():
    """
    Test the /columns endpoint to verify it returns all properties
    from the JSON data file.
    """
    url = "http://localhost:8000/columns"

    try:
        response = requests.get(url)
        response.raise_for_status()

        columns = response.json()
        print(f"Found {len(columns)} properties in the JSON data.")

        # Print the first 10 properties as a sample
        print("\nSample properties:")
        for prop in columns[:10]:
            print(f"- {prop}")

        print(f"\n... and {len(columns) - 10} more properties.")

        # Save the full list to a file for further examination
        with open("extracted_properties.json", "w") as f:
            json.dump(columns, f, indent=2)

        print("\nFull property list saved to 'extracted_properties.json'")

        return True

    except requests.exceptions.ConnectionError:
        print("Error: Could not connect to the API. Make sure the server is running.")
    except requests.exceptions.HTTPError as e:
        print(f"HTTP Error: {e}")
    except Exception as e:
        print(f"Error: {e}")

    return False

if __name__ == "__main__":
    print("Testing /columns endpoint...\n")
    success = test_columns_endpoint()

    if success:
        print("\nTest completed successfully.")
    else:
        print("\nTest failed.")
