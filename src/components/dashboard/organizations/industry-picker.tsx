"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { MAX_ORG_INDUSTRIES, type OrganizationIndustry } from "@/types/organization";

interface Props {
  id: string;
  /** What admins currently offer. */
  options: OrganizationIndustry[];
  /** The picks, main industry first. */
  value: OrganizationIndustry[];
  onChange: (value: OrganizationIndustry[]) => void;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  describedBy?: string;
  invalid?: boolean;
}

/** Searchable multi-select for an organization's industries (up to three). */
export function IndustryPicker({ id, options, value, onChange, loading, failed, onRetry, describedBy, invalid }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = new Set(value.map((industry) => industry.id));
  const full = value.length >= MAX_ORG_INDUSTRIES;

  const toggle = (industry: OrganizationIndustry) => {
    if (selected.has(industry.id)) onChange(value.filter((item) => item.id !== industry.id));
    else if (!full) onChange([...value, industry]);
  };

  return (
    <div className="space-y-2">
      {failed ? (
        <p className="text-sm text-red-600" role="alert">
          We couldn&apos;t load the industries.{" "}
          <button type="button" onClick={onRetry} className="font-medium underline">
            Try again
          </button>
        </p>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              id={id}
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              disabled={loading}
              className={cn("w-full justify-between font-normal text-gray-500", invalid && "border-red-500")}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading industries…
                </span>
              ) : value.length === 0 ? (
                "Choose an industry"
              ) : full ? (
                `${MAX_ORG_INDUSTRIES} of ${MAX_ORG_INDUSTRIES} chosen`
              ) : (
                "Add another"
              )}
              <ChevronsUpDown className="h-4 w-4 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
            <Command>
              <CommandInput placeholder="Search industries" value={search} onValueChange={setSearch} />
              {full && (
                <p className="border-b px-3 py-2 text-xs text-gray-500">
                  You can choose up to {MAX_ORG_INDUSTRIES}. Remove one to pick another.
                </p>
              )}
              <CommandList className="max-h-52">
                <CommandEmpty>No industry matches.</CommandEmpty>
                <CommandGroup>
                  {options.map((industry) => (
                    <CommandItem
                      key={industry.id}
                      value={industry.name}
                      disabled={full && !selected.has(industry.id)}
                      onSelect={() => {
                        toggle(industry);
                        setSearch(""); // ready for the next one
                        if (!selected.has(industry.id) && value.length + 1 >= MAX_ORG_INDUSTRIES) setOpen(false);
                      }}
                    >
                      <Check className={cn("h-4 w-4", selected.has(industry.id) ? "opacity-100" : "opacity-0")} />
                      {industry.name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}

      {/* Below the field, so the field and its list stay put as picks are added. */}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Selected industries">
          {value.map((industry, index) => (
            <li
              key={industry.id}
              className="flex items-center gap-1.5 rounded-full bg-[#93C01F]/15 py-1 pl-3 pr-1.5 text-sm text-[#1F3A4C]"
            >
              {industry.name}
              {index === 0 && value.length > 1 && <span className="text-xs text-[#5F8B0A]">Main</span>}
              <button
                type="button"
                onClick={() => toggle(industry)}
                aria-label={`Remove ${industry.name}`}
                className="rounded-full p-1 hover:bg-[#93C01F]/25"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
