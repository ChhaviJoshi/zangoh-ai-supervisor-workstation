// src/components/MetricsCard.js
import React from "react";
import { Box, Flex, Text, useColorModeValue } from "@chakra-ui/react";

const MetricsCard = ({ title, value, unit, color = "purple" }) => {
  const bg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const labelColor = useColorModeValue("gray.500", "gray.400");

  return (
    <Box
      bg={bg}
      borderRadius="xl"
      boxShadow="sm"
      p={5}
      border="1px solid"
      borderColor={borderColor}
    >
      <Text fontSize="sm" color={labelColor} fontWeight="medium">
        {title}
      </Text>
      <Flex align="baseline" mt={3} gap={2}>
        <Text fontSize="3xl" fontWeight="bold" color={`${color}.600`}>
          {value}
        </Text>
        {unit && (
          <Text fontSize="sm" color={labelColor} fontWeight="medium">
            {unit}
          </Text>
        )}
      </Flex>
    </Box>
  );
};

export default MetricsCard;
