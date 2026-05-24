# Bid Intelligence / Tender Automation System

AI-assisted tender review platform that turns large bid packages into structured requirements, checklists, clarification questions, and proposal support workflows.

## Problem

Tender reviews are often slow because technical, sales, and management teams need to read long documents, extract requirements, and coordinate decisions manually. Critical obligations can be missed when evidence is scattered across PDFs, spreadsheets, and emails. The process needs speed, traceability, and human control without exposing sensitive bid data.

## Solution

This system demonstrates a tender automation workflow that ingests bid documents, extracts requirements, maps them to evidence, and prepares review outputs for human approval. It is designed as a portfolio-safe version of a practical bid intelligence workflow, with all real client and tender data removed.

## Workflow Infographic

![Bid Intelligence workflow](docs/infographic.svg)

## System Architecture

- FastAPI backend for ingestion, extraction, and project APIs.
- Next.js frontend for review panels, document context, and approval flow.
- PostgreSQL-ready data model for projects, documents, requirements, and audit trails.
- AI extraction layer using GPT/Claude-style providers behind human review gates.
- Document parsing and evidence mapping for auditable bid decisions.

## Tools Used

OpenAI/GPT API, Claude API, n8n, Salesforce-style CRM workflow, Netlify-hosted web platform, FastAPI, Next.js, PostgreSQL, document parsing, and human approval gates.

## Key Features

- Tender document ingestion and structured extraction.
- Compliance checklist generation.
- Clarification question drafting.
- Proposal and pricing support workflow.
- Evidence-first review design with fuzzy-match confidence thresholds.
- Human approval gates before any final output is used.

## Example Workflow

1. Upload a tender package.
2. Parse documents into structured sections.
3. Extract requirements and risks with AI assistance.
4. Generate checklist and clarification drafts.
5. Review evidence and approve final proposal package.

## Business Impact

The workflow is designed to reduce tender review from roughly two weeks to one day, with around 90% less manual review time for repetitive extraction and checklist work. The key design decision is an evidence rule that requires high-confidence matches, such as a 0.85 fuzzy-match threshold, before a requirement is treated as supported. This keeps AI output useful while preserving accountability for final commercial decisions.

## Security & Data Privacy

This repository is a portfolio-safe version of the system. All real client data, API keys, tender documents, CRM exports, generated proposals, calendar outputs, and operational results have been removed. Any files shown are empty placeholders or dummy samples created only to demonstrate the workflow structure.

## How to Run Locally

1. Copy `.env.example` to `.env` and add your own local credentials.
2. Install backend dependencies in `api`.
3. Install frontend dependencies in `frontend`.
4. Run the API and frontend locally.
5. Use only dummy documents when testing this public version.

## Future Improvements

- Add provider abstraction for multiple AI models.
- Add role-based approval workflows.
- Add deeper CRM handoff and audit reporting.
