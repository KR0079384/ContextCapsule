#!/usr/bin/env node

import { Command } from "commander";
import { CORE_VERSION } from "@context-capsule/core";

/**
 * Creates the root Context Capsule CLI program.
 */
export function createProgram(): Command {
  const program = new Command();

  program
    .name("context-capsule")
    .description("Local-first state compiler for AI conversations")
    .version(CORE_VERSION);

  return program;
}

const isDirectExecution =
  process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isDirectExecution) {
  createProgram().parse();
}
