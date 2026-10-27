import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { calculateBmi, classifyBmi, validateHeight } from "@/lib/bmi";

describe("BMI (Singapore Asian cut-offs)", () => {
  it("calculates BMI from kg and cm, rounded to one decimal", () => {
    expect(calculateBmi(60, 160)).toBe(23.4);
    expect(calculateBmi(null, 160)).toBeNull();
    expect(calculateBmi(60, null)).toBeNull();
  });

  it("classifies below 18.5 as underweight", () => {
    expect(classifyBmi(18.4).id).toBe("underweight");
    expect(classifyBmi(18.5).id).toBe("healthy");
  });

  it("classifies 18.5 to 22.9 as healthy and 23.0 as overweight", () => {
    expect(classifyBmi(22.9).id).toBe("healthy");
    expect(classifyBmi(23).id).toBe("overweight");
  });

  it("classifies 27.4 as overweight and 27.5 and above as obese", () => {
    expect(classifyBmi(27.4).id).toBe("overweight");
    expect(classifyBmi(27.5).id).toBe("obese");
    expect(classifyBmi(40).id).toBe("obese");
  });

  it("accepts heights from 90 to 250 cm, also written in metres", () => {
    expect(validateHeight("162")).toEqual({ value: 162, error: null });
    expect(validateHeight("1.62")).toEqual({ value: 162, error: null });
    expect(validateHeight("89").error).not.toBeNull();
    expect(validateHeight("251").error).not.toBeNull();
    expect(validateHeight("").error).not.toBeNull();
  });
});
