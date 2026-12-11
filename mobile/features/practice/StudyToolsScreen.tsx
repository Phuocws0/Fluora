import { useCallback } from "react";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { practiceApi } from "./practice.service";
import {
  Button,
  GardenSubtitle,
  LinkCard,
  PracticePage,
  ResourceState,
  Section,
  s,
  useResource,
} from "./practice-ui";
import { LocalizedText as Text } from "../i18n/i18n";
import { ListeningTool } from "./audio-tools/ListeningTool";
import { PronunciationTool } from "./audio-tools/PronunciationTool";
import {
  listeningContent,
  pronunciationContent,
} from "./audio-tools/audio-content";
import { WritingTool } from "./language-tools/WritingTool";
import { GrammarTool } from "./language-tools/GrammarTool";
import { WordMapTool } from "./language-tools/WordMapTool";
import {
  CityTool,
  CafeTool,
  TransitTool,
} from "./language-tools/SituationTools";
import {
  writingContent,
  grammarContent,
  wordMapContent,
  cityContent,
  cafeContent,
  transitContent,
} from "./language-tools/content";

export function StudyToolsCatalog() {
  const resource = useResource(practiceApi.tools);
  return (
    <PracticePage title="Explore your study tools">
      <GardenSubtitle>
        Short, focused activities for your daily language garden.
      </GardenSubtitle>
      <ResourceState resource={resource} />
      {resource.data?.map((tool) => (
        <LinkCard
          key={tool.id}
          title={tool.title}
          detail={tool.kind}
          onPress={() =>
            router.push({
              pathname: "/practice/tools/[toolId]",
              params: { toolId: tool.id },
            })
          }
        />
      ))}
      <Section>YOUR LEARNING RECORDS</Section>
      <LinkCard
        title="Dictionary"
        onPress={() =>
          router.push({
            pathname: "/practice/[section]",
            params: { section: "dictionary" },
          })
        }
      />
      <LinkCard
        title="Personal error notebook"
        detail="Review mistakes derived from your answers"
        onPress={() =>
          router.push({
            pathname: "/practice/[section]",
            params: { section: "review" },
          })
        }
      />
      <LinkCard
        title="Learning calendar"
        detail="Recorded learning activity"
        onPress={() => router.push("/learning/calendar" as Href)}
      />
      <LinkCard
        title="Weekly planner"
        detail="Planned study sessions"
        onPress={() => router.push("/planner")}
      />
      <LinkCard
        title="Spaced review schedule"
        onPress={() =>
          router.push({
            pathname: "/practice/[section]",
            params: { section: "review" },
          })
        }
      />
    </PracticePage>
  );
}
export function StudyToolScreen() {
  const { toolId = "", mode } = useLocalSearchParams<{
    toolId: string;
    mode?: string;
  }>();
  return (
    <StudyTool
      key={toolId + ":" + (mode ?? "")}
      id={toolId}
      initialMode={mode}
    />
  );
}
function StudyTool({ id, initialMode }: { id: string; initialMode?: string }) {
  const resource = useResource(useCallback(() => practiceApi.tool(id), [id]));
  if (!resource.data)
    return (
      <PracticePage title="Study tool">
        <ResourceState resource={resource} />
      </PracticePage>
    );
  const tool = resource.data;
  try {
    if (
      !Number.isInteger(tool.contentVersion) ||
      !tool.contentVersion ||
      tool.contentVersion < 1
    )
      throw new Error("Tool version is unavailable. Reload this screen.");
    const reload = () => void resource.refresh();
    switch (id) {
      case "listening":
        return (
          <ListeningTool
            key={tool.contentVersion}
            tool={tool}
            content={listeningContent(tool.content)}
            initialMode={initialMode}
            reload={reload}
          />
        );
      case "pronunciation":
        return (
          <PronunciationTool
            key={tool.contentVersion}
            tool={tool}
            content={pronunciationContent(tool.content)}
            initialMode={initialMode}
            reload={reload}
          />
        );
      case "writing":
        return (
          <WritingTool
            key={tool.contentVersion}
            tool={tool}
            content={writingContent(tool.content)}
            initialMode={initialMode}
          />
        );
      case "grammar":
        return (
          <GrammarTool
            key={tool.contentVersion}
            tool={tool}
            content={grammarContent(tool.content)}
            initialMode={initialMode}
          />
        );
      case "word-map":
        return (
          <WordMapTool
            key={tool.contentVersion}
            tool={tool}
            content={wordMapContent(tool.content)}
            initialMode={initialMode}
          />
        );
      case "city":
        return (
          <CityTool
            key={tool.contentVersion}
            tool={tool}
            content={cityContent(tool.content)}
          />
        );
      case "cafe":
        return (
          <CafeTool
            key={tool.contentVersion}
            tool={tool}
            content={cafeContent(tool.content)}
          />
        );
      case "transit":
        return (
          <TransitTool
            key={tool.contentVersion}
            tool={tool}
            content={transitContent(tool.content)}
          />
        );
      default:
        throw new Error("This study tool is not supported.");
    }
  } catch (cause) {
    return (
      <PracticePage title="Study tool unavailable">
        <Text style={s.error}>
          {cause instanceof Error
            ? cause.message
            : "Reload the current content."}
        </Text>
        <Button label="Reload tool" onPress={() => void resource.refresh()} />
      </PracticePage>
    );
  }
}
