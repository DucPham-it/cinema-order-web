import { pathToFileURL } from "node:url";
import { realpathSync, unlinkSync } from "node:fs";
import { basename, isAbsolute, relative, sep } from "node:path";

// noSnippets only controls HTML. Playwright also attaches source and page snapshots
// to failed attempts, including retries. Keep assertion errors and unrelated attachments.
export default class CiBrowserReporter {
  onTestEnd(test, result) {
    // HTML also reads 100 lines either side of each failure independently of noSnippets.
    // Keep a navigable file URL, line, column and original stack without a readable native path.
    for (const error of result.errors) {
      delete error.snippet;
      if (error.location?.file && isAbsolute(error.location.file))
        error.location = { ...error.location, file: pathToFileURL(error.location.file).href };
    }
    for (const attachment of [...result.attachments]) {
      if (attachment.name !== "error-context" || attachment.contentType !== "text/markdown" ||
          !attachment.path || basename(attachment.path) !== "error-context.md") continue;
      const path = relative(realpathSync(test.parent.project().outputDir), realpathSync(attachment.path));
      if (isAbsolute(path) || path.startsWith(".." + sep)) continue;
      unlinkSync(attachment.path);
      result.attachments.splice(result.attachments.indexOf(attachment), 1);
    }
  }
}
