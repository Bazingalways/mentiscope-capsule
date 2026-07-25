# MentiScope RIASEC Career Interest Microservice

## Overview
This microservice is an independent, behavior-based assessment module designed for Holland's RIASEC Career Interest model (Realistic, Investigative, Artistic, Social, Enterprising, Conventional). It integrates seamlessly into the central MentiScope platform.

## Features
- **Independent FastAPI Service**: Operates autonomously on port `8001`.
- **Database Persistence**: Stores active sessions and real-time click telemetry via SQLite (`mentiscope_riasec.db`).
- **Telemetry Event Logging**: Tracks reaction times (`reaction_time_ms`), selected options, and dimension counts per session.
- **MentiScope SDK Standardized Output**: Formats final results matching the common platform Assessment SDK specification.

## Setup & Execution
```bash
# Activate virtual environment
source venv/bin/activate

# Install required dependencies
pip install -r requirements.txt

# Launch the FastAPI microservice
uvicorn src.main:app --reload --port 8001
