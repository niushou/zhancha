import { questionCategories } from "../data/questionCategories";

interface Props {
  value: string;
  onChange: (id: string) => void;
  compact?: boolean;
}

export function QuestionPicker({ value, onChange, compact = false }: Props) {
  return (
    <fieldset className={`question-picker${compact ? " compact" : ""}`}>
      <legend>
        <span>先定所观之事</span>
        <small>
          只选类别，不必输入姓名或具体问题。先定所问，结果页才能检查是否相应。
        </small>
      </legend>
      <div className="question-grid">
        {questionCategories.map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={value === category.id}
            className={
              value === category.id
                ? "question-option active"
                : "question-option"
            }
            onClick={() => onChange(category.id)}
          >
            <strong>{category.label}</strong>
            {!compact && <small>{category.hint}</small>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
