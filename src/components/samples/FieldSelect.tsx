import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from 'components/ui/select';
import { useData } from 'store/app.store';

export function FieldSelect({
  value,
  onChange,
  exclude,
  className,
  placeholder = 'Choose a field',
}: {
  value: string | undefined;
  onChange: (id: string) => void;
  exclude?: string;
  className?: string;
  placeholder?: string;
}) {
  const data = useData();
  const growers = [...new Set(data.fields.map((f) => f.grower))].sort();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className} aria-label={placeholder}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {growers.map((g) => (
          <SelectGroup key={g}>
            <SelectLabel>{g}</SelectLabel>
            {data.fields
              .filter((f) => f.grower === g && f.id !== exclude)
              .map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.name}
                </SelectItem>
              ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
