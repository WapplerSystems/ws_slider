<?php

declare(strict_types=1);

namespace WapplerSystems\WsSlider\Utility;

/**
 * Rules for values that end up in the generated slider configuration.
 *
 * - Renderer names select a factory class, a partial and a FlexForm file, so only
 *   plain alphanumeric names are accepted.
 * - Option values prefixed with "js:" are written into the generated script as they are.
 *   That is meant for integrators (TypoScript). Values that come from records (FlexForm of
 *   the content element or of a preset) are passed on as plain strings instead.
 */
final class SliderOptionsUtility
{
    /**
     * Value is written into the generated script without encoding (TypoScript only).
     */
    public const PREFIX_RAW = 'js:';

    /**
     * Value is always written as a string, whatever follows the prefix.
     */
    public const PREFIX_STRING = 'str:';

    private const RENDERER_PATTERN = '/^[A-Za-z0-9]+$/D';

    public static function isValidRendererKey(mixed $renderer): bool
    {
        return is_string($renderer) && preg_match(self::RENDERER_PATTERN, $renderer) === 1;
    }

    /**
     * Marks every "js:" value (and every value that already carries the string prefix)
     * as plain string, recursively. Used for options that come from records.
     */
    public static function treatRawValuesAsStrings(array $options): array
    {
        foreach ($options as $key => $value) {
            if (is_array($value)) {
                $options[$key] = self::treatRawValuesAsStrings($value);
            } elseif (is_string($value)
                && (str_starts_with($value, self::PREFIX_RAW) || str_starts_with($value, self::PREFIX_STRING))
            ) {
                $options[$key] = self::PREFIX_STRING . $value;
            }
        }

        return $options;
    }
}
