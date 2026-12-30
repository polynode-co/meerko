import Image from "next/image";
import { alternativeBySlug } from "@/lib/content";
import { replacedTools } from "@/lib/pricing";
import { PlanCard } from "../site/plan-card";
import { InView } from "./in-view";
import { Ticks, body } from "./parts";
import css from "./plans.module.css";

// Three kinds of tools, and lines from them into the one plan. Side by side from 1024px, on top of each other below.

/** The lines, grey dashes under the yellow ones that draw over them. Both ends stay put when the box stretches. */
function Lines({ viewBox, paths, className }: { viewBox: string; paths: string[]; className: string }) {
  return (
    <svg aria-hidden viewBox={viewBox} preserveAspectRatio="none" fill="none" strokeWidth={1.6} className={className}>
      {[css.dashes, css.lines].map((look) => (
        <g key={look} className={look}>
          {paths.map((d) => (
            <path key={d} d={d} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      ))}
    </svg>
  );
}

function Tools() {
  return (
    <ul className="flex flex-col gap-2 xl:gap-[26px]">
      {replacedTools.map(({ job, tools }, i) => (
        <li key={job} data-last={i === replacedTools.length - 1 || undefined} className="relative flex h-[88px] flex-col border border-black/12 bg-white px-3.5 pt-3.5 xl:h-[110px] xl:px-5 xl:pt-[26px]">
          <Ticks />
          <h3 className={body}>{job}</h3>
          <ul className="mt-0.5 grid grid-cols-[98fr_102fr_120fr] max-[359px]:grid-cols-[82fr_74fr_96fr] sm:grid-cols-3 lg:grid-cols-[98fr_102fr_120fr] xl:mt-1.5 xl:grid-cols-3">
            {tools.map((slug) => {
              const { name, logo } = alternativeBySlug(slug);
              return (
                <li key={slug}>
                  <a
                    href={`/alternatives/${slug}`}
                    className="flex h-11 w-fit items-center gap-2 text-[14px] leading-[1.2] tracking-[-0.1px] whitespace-nowrap text-[#0a0a0a]/75 underline-offset-4 hover:text-[#0a0a0a] hover:underline max-[359px]:gap-1.5 max-[359px]:text-[13px] xl:h-9 xl:gap-2.5 xl:text-[16px]"
                  >
                    <Image src={logo} alt="" width={24} height={24} className="size-[18px] shrink-0 object-contain max-[359px]:size-4 xl:size-[22px]" />
                    {name}
                  </a>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function Plans() {
  return (
    <div className="flex w-full max-w-[1160px] flex-col items-center gap-9 pt-4 lg:pt-0">
      <InView watch="[data-last]" className={`${css.strip} grid w-full max-w-[578px] lg:max-w-none lg:grid-cols-[452fr_130fr_578fr] lg:items-center`}>
        <Tools />
        <Lines viewBox="0 0 350 56" className="h-14 w-full lg:hidden" paths={["M60 0c0 34 115 16 115 56", "M175 0v56", "M290 0c0 34-115 16-115 56"]} />
        {/* From the middle of each tile, so once per tile height. */}
        <Lines viewBox="0 0 130 280" className="hidden h-[280px] w-full lg:block xl:hidden" paths={["M0 44c80 0 44 96 130 96", "M0 140h130", "M0 236c80 0 44-96 130-96"]} />
        <Lines viewBox="0 0 130 382" className="hidden h-[382px] w-full xl:block" paths={["M0 55c80 0 44 136 130 136", "M0 191h130", "M0 327c80 0 44-136 130-136"]} />
        <PlanCard as="h3" />
      </InView>
      <p className="max-w-[290px] text-center text-balance font-sans text-[13px] leading-[1.54] tracking-[-0.1px] text-[#6b6b6b] sm:max-w-none">
        Some of these tools do more than one job. Names and logos belong to their owners, and Meerko is not affiliated with them.
      </p>
    </div>
  );
}
