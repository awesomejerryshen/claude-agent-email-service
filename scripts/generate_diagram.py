#!/usr/bin/env python3
"""
Generate architecture diagram image for Claude Agent Email Service platform.
Uses nano-banana-pro for AI image generation.
"""

import sys
import os
from pathlib import Path
import io
import json

def main():
    try:
        import subprocess
        import signal
        
        # Read prompt
        prompt = sys.stdin.read().strip()
        print(f"Generating architecture diagram for: {prompt}", file=sys.stderr)
        
        # Run python script
        result = subprocess.run([
            "uv", "run", "nano-banana-pro", 
            "scripts/generate_image.py", 
            "--prompt", prompt,
            "--filename", "claude-architecture-diagram.png",
            "--resolution", "2K"
        ], capture_output=True, text=True, timeout=120)
        
        # Print output
        print(result.stdout, file=sys.stderr)
        
        # Print media path for OpenClaw
        if result.returncode == 0:
            if "MEDIA:" in result.stdout:
                lines = result.stdout.split('\n')
                for line in lines:
                    if "MEDIA:" in line:
                        media_path = line.split('MEDIA:')[1].strip()
                        print(media_path)
        
    except KeyboardInterrupt:
        print("\nImage generation interrupted", file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
