const { Icon } = require("../../include/util/lucide");

module.exports = function ArchiveYearPicker({ years, selected, label, closeLabel, allLabel }) {
  return (
    <div id="archive-year-picker" class="archive-year-picker" popover="auto" role="dialog" tabindex="-1" aria-label={label}>
      <button type="button" class="archive-year-picker__close" data-year-close aria-label={closeLabel}>
        <Icon name="x" size={18} />
      </button>
      <div class="archive-year-picker__options" role="listbox" aria-label={label}>
        {years.map(({ year }) => {
          const isSelected = String(year) === selected;
          return (
            <button key={String(year)} type="button" class="archive-year-picker__item" role="option" data-year-option={String(year)} aria-selected={String(isSelected)} tabindex={isSelected ? "0" : "-1"}>
              <span class="archive-year-picker__label">{year}</span>
            </button>
          );
        })}
        <button type="button" class="archive-year-picker__item archive-year-picker__item--all" role="option" data-year-option="all" aria-selected="false" tabindex="-1">
          <span class="archive-year-picker__label">{allLabel}</span>
        </button>
      </div>
    </div>
  );
};
