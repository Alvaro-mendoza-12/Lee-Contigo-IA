export function compactStudentCode(value: string) {
  return value.replace(/[\s\u2010-\u2015-]/g, "");
}

export function formatStudentCode(value: string) {
  const code = compactStudentCode(value);
  if (!/^[0-9a-f]{1,16}$/i.test(code)) return value;
  return code.toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");
}
