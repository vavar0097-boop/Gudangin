export function isValidMasterCode(value: string, maxLength = 40) {
  return (
    value.length > 0 &&
    value.length <= maxLength &&
    /^[A-Z0-9][A-Z0-9_-]*$/.test(value)
  );
}

export function isValidSku(value: string) {
  return (
    value.length > 0 &&
    value.length <= 40 &&
    /^[A-Z0-9][A-Z0-9._/-]*$/.test(value)
  );
}

export function isValidNonNegativeDecimal(value: string, scale: number) {
  if (!Number.isInteger(scale) || scale < 0 || scale > 18) {
    return false;
  }

  if (scale === 0) {
    return /^\d{1,18}$/.test(value);
  }

  if (scale === 18) {
    return /^(?:0|0?\.\d{1,18})$/.test(value);
  }

  const integerDigits = 18 - scale;
  const expression = new RegExp(`^\\d{1,${integerDigits}}(?:\\.\\d{1,${scale}})?$`);
  return expression.test(value);
}
