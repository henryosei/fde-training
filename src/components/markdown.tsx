import ReactMarkdown, { type Options } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import { CodeBlock } from "@/components/code-block";

// Outside the component: a new one on each render would reset every CodeBlock
// while an answer streams in.
const components: Options["components"] = {
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
};
const rehypePlugins = [rehypeHighlight];
// An image loads without a click, so a web page that misleads the model could
// use its address to send the chat elsewhere.
const disallowedElements = ["img"];

/**
 * Markdown that a model wrote. Code is highlighted when its block names a
 * language, in the colors of .hljs in globals.css.
 */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="space-y-4 leading-relaxed wrap-anywhere [&_a]:underline [&_a]:underline-offset-4 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-sm">
      <ReactMarkdown
        components={components}
        rehypePlugins={rehypePlugins}
        disallowedElements={disallowedElements}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
