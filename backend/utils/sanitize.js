const stripUndefined = (value) => {
  if (Array.isArray(value)) {
    return value.map(stripUndefined);
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).reduce((acc, [key, val]) => {
      if (val === undefined) {
        return acc;
      }
      acc[key] = stripUndefined(val);
      return acc;
    }, {});
  }
  return value;
};

module.exports = {
  stripUndefined
};
