export const FILL_DERIVED_STYLE_PROPS = [
  "backgroundColor",
  "backgroundImage",
  "backgroundSize",
];
export function isFillDerivedStyleProp(property) {
  return FILL_DERIVED_STYLE_PROPS.includes(property);
}
export function sanitizeFillDerivedStylePatch(styles, fillV2Enabled) {
  if (!fillV2Enabled) return styles;
  return Object.fromEntries(
    Object.entries(styles).filter(([key]) => !isFillDerivedStyleProp(key)),
  );
}
function resolveChildPath(parentId, childPath, childrenMap) {
  if (typeof childPath === "string") {
    const children = childrenMap.get(parentId);
    if (!children || children.length === 0) return [];
    const target = childPath.toLowerCase();
    return children.filter((c) => c.type.toLowerCase() === target);
  }
  let currentIds = [parentId];
  for (let i = 0; i < childPath.length; i++) {
    const stepTag = childPath[i].toLowerCase();
    const isLast = i === childPath.length - 1;
    const nextElements = [];
    for (const pid of currentIds) {
      const children = childrenMap.get(pid);
      if (!children || children.length === 0) continue;
      for (const child of children) {
        if (child.type.toLowerCase() === stepTag) {
          nextElements.push(child);
        }
      }
    }
    if (nextElements.length === 0) return [];
    if (isLast) return nextElements;
    currentIds = nextElements.map((e) => e.id);
  }
  return [];
}
function childHasValue(childProps, propKey, asStyle) {
  if (asStyle) {
    const style = childProps.style;
    return style != null && style[propKey] != null;
  }
  return childProps[propKey] != null;
}
function shouldSkipByConflict(childProps, skipIfSet) {
  if (!skipIfSet || skipIfSet.length === 0) return false;
  const style = childProps.style;
  if (!style) return false;
  for (const key of skipIfSet) {
    if (style[key] != null) return true;
  }
  return false;
}
export function buildPropagationUpdates(
  parentElement,
  changedProps,
  rules,
  childrenMap,
  elementsMap,
) {
  const updatesById = new Map();
  let mergedProps = null;
  for (const rule of rules) {
    const isFixedStyleRule =
      rule.parentProp === undefined && rule.styleValue !== undefined;
    if (!isFixedStyleRule && rule.parentProp !== undefined) {
      if (!(rule.parentProp in changedProps)) continue;
    } else if (!isFixedStyleRule) {
      continue;
    }
    const targets = resolveChildPath(
      parentElement.id,
      rule.childPath,
      childrenMap,
    );
    if (targets.length === 0) continue;
    for (const target of targets) {
      const element = elementsMap.get(target.id);
      if (!element) continue;
      const childProp = rule.childProp ?? rule.parentProp;
      if (childProp === undefined) continue;
      if (
        !rule.override &&
        shouldSkipByConflict(element.props, rule.skipIfSet)
      ) {
        continue;
      }
      let value;
      if (isFixedStyleRule) {
        value = rule.styleValue;
      } else {
        value = changedProps[rule.parentProp];
        if (rule.transform) {
          try {
            if (!mergedProps)
              mergedProps = { ...parentElement.props, ...changedProps };
            value = rule.transform(value, mergedProps);
          } catch {
            console.warn(
              `[Propagation] transform failed: ${rule.parentProp} → ${String(rule.childPath)}`,
            );
            continue;
          }
          if (value === undefined) continue;
        }
      }
      let existing = updatesById.get(target.id);
      if (!existing) {
        existing = {};
        updatesById.set(target.id, existing);
      }
      if (rule.asStyle) {
        if (!existing.style) existing.style = {};
        existing.style[childProp] = value;
      } else {
        existing[childProp] = value;
      }
    }
  }
  return Array.from(updatesById, ([elementId, props]) => ({
    elementId,
    props,
    ...(props.style ? { mergeStyle: true } : {}),
  }));
}
const fieldErrorStatePropagationRules = [
  {
    parentProp: "errorMessage",
    childPath: "FieldError",
    childProp: "children",
    override: true,
  },
  {
    parentProp: "isInvalid",
    childPath: "FieldError",
    childProp: "display",
    asStyle: true,
    override: true,
    transform: (value) => (value ? "block" : "none"),
  },
];
function sanitizeInspectorProps(props) {
  const nextProps = { ...props };
  const rawStyle = nextProps.style;
  if (rawStyle && typeof rawStyle === "object" && !Array.isArray(rawStyle)) {
    nextProps.style = sanitizeFillDerivedStylePatch(rawStyle, true);
  }
  return nextProps;
}
function sanitizePropsPatch(props) {
  const nextProps = { ...props };
  const rawStyle = nextProps.style;
  if (rawStyle && typeof rawStyle === "object" && !Array.isArray(rawStyle)) {
    nextProps.style = sanitizeFillDerivedStylePatch(rawStyle, true);
  }
  return nextProps;
}
export function applyBatchStylePatch(currentProps, patchProps, mergeStyle) {
  if (!mergeStyle) return patchProps;
  const patchStyle = patchProps.style;
  const currentStyle = currentProps.style;
  if (!patchStyle || !currentStyle) return patchProps;
  return { ...patchProps, style: { ...currentStyle, ...patchStyle } };
}
export function updateField(parent, child, changes) {
  const childUpdates = buildPropagationUpdates(
    parent,
    changes,
    fieldErrorStatePropagationRules,
    new Map([[parent.id, [child]]]),
    new Map([[child.id, child]]),
  );
  const batchChildUpdates = childUpdates.map((u) => ({
    elementId: u.elementId,
    props: u.props,
    ...(u.mergeStyle ? { mergeStyle: true } : {}),
  }));
  const batch = batchChildUpdates.map((update) => ({
    ...update,
    props: sanitizeInspectorProps(update.props),
  }));
  const normalizedUpdates = batch.map((update) => ({
    ...update,
    props: sanitizePropsPatch(update.props),
  }));
  let output = child;
  for (const { elementId, props: rawProps, mergeStyle } of normalizedUpdates) {
    const element = child.id === elementId ? child : undefined;
    if (element) {
      const props = applyBatchStylePatch(element.props, rawProps, mergeStyle);
      const merged = { ...element, props: { ...element.props, ...props } };
      output = merged;
    }
  }
  return output.props;
}
