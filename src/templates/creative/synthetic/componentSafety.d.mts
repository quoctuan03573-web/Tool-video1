export function auditCustomComponentSource(
  sourceCode: string,
  fileName?: string,
): {safe: boolean; issues: string[]};

export function auditVideoVisualsDir(videoBase: string): {
  safe: boolean;
  filesChecked: number;
  issues: string[];
};

