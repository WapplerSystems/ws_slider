<?php

declare(strict_types=1);

namespace WapplerSystems\WsSlider\Utility;

/**
 * Renderer names select a partial and a FlexForm file, so only plain
 * alphanumeric names are accepted.
 */
final class SliderOptionsUtility
{
    private const RENDERER_PATTERN = '/^[A-Za-z0-9]+$/D';

    public static function isValidRendererKey(mixed $renderer): bool
    {
        return is_string($renderer) && preg_match(self::RENDERER_PATTERN, $renderer) === 1;
    }
}
